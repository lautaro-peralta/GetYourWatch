import { create, forget, type Effect, type Spec } from './effects';

/* Dibuja todos los efectos fuera del hilo de la página: por más que un shader tarde, el scroll y los
   botones no se enteran. Solo trabaja en lo que se ve, y cada efecto se mide al arrancar: si a la placa
   le cuesta más de lo que corresponde, baja su resolución; si ni así alcanza, queda la imagen fija.

   Hay un solo contexto de WebGL para todos: cada efecto se dibuja ahí y se copia a su lienzo. Uno por
   lienzo no sirve, porque Chrome permite 4 por Worker y apaga los más viejos. */

export type ToWorker =
  | { do: 'add'; id: number; spec: Spec; canvas: OffscreenCanvas; w: number; h: number }
  | { do: 'size'; id: number; w: number; h: number }
  | { do: 'show'; id: number; on: boolean }
  | { do: 'aim'; id: number; x: number; y: number }
  | { do: 'tint'; id: number; hex: string }
  | { do: 'drop'; id: number }
  | { do: 'run'; on: boolean };
export type FromWorker = { id: number; live: boolean; gpu?: boolean };

interface Item { id: number; spec: Spec; canvas: OffscreenCanvas; out: OffscreenCanvasRenderingContext2D; fx?: Effect; w: number; h: number; fit: number; ms: number; on: boolean; last: number }

/** Milisegundos de placa que puede gastar cada efecto, y todos juntos en un cuadro de pantalla. */
const BUDGET = 4;

// El proyecto compila con los tipos de la página; del Worker solo hacen falta estos.
const scope = self as unknown as {
  postMessage: (m: FromWorker) => void;
  onmessage: (e: MessageEvent<ToWorker>) => void;
  requestAnimationFrame?: (run: (now: number) => void) => number;
};
const items = new Map<number, Item>();
const surface = new OffscreenCanvas(1, 1);
const gl = surface.getContext('webgl2', { antialias: false, depth: false, stencil: false, powerPreference: 'low-power' });
const info = gl?.getExtension('WEBGL_debug_renderer_info');
/** Sin placa de video dibuja el procesador, el mismo que mueve la página: los efectos van a la mitad de cuadros. */
const gpu = !/swiftshader|llvmpipe|software|basic render/i.test(gl?.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? 'software');
let running = true;
let frame = 0;

const wake = () => void (frame ||= scope.requestAnimationFrame?.(tick) ?? Number(setTimeout(() => tick(performance.now()), 16)));

function draw(it: Item, dt: number, probe?: boolean) {
  const { w, h, canvas, out } = it;
  const scale = it.fx!.scale * it.fit;
  const W = Math.max(1, Math.round(w * scale));
  const H = Math.max(1, Math.round(h * scale));
  if (canvas.width !== W || canvas.height !== H) Object.assign(canvas, { width: W, height: H });
  if (surface.width < W || surface.height < H) Object.assign(surface, { width: Math.max(surface.width, W), height: Math.max(surface.height, H) });
  it.fx!.draw({ w, h, W, H, scale, dt, probe });
  out.globalCompositeOperation = 'copy';
  out.drawImage(surface, 0, surface.height - H, W, H, 0, 0, W, H);
}

function tick(now: number) {
  frame = 0;
  const seen = [...items.values()].filter(it => it.on && it.fx && (running || it.fx.entering?.())).sort((a, b) => a.last - b.last);
  if (!seen.length) return;
  // Del tamaño justo para lo que se está viendo: es lo que se copia en cada dibujo.
  const width = Math.max(...seen.map(it => it.canvas.width));
  const height = Math.max(...seen.map(it => it.canvas.height));
  if (surface.width !== width || surface.height !== height) Object.assign(surface, { width, height });
  // Por turnos, empezando por el más atrasado: lo que no entra en este cuadro de pantalla pasa al que sigue.
  let left = BUDGET;
  for (const it of seen) {
    const gap = now - it.last;
    const { every, entering } = it.fx!;
    if (left <= 0 || gap < (entering?.() ? 33 : every) * (gpu ? 1 : 2) - 4) continue;
    left -= it.ms;
    it.last = now;
    draw(it, Math.min(gap, 100) / 1000);
  }
  wake();
}

/** Tiempo real de un cuadro: leer un píxel obliga a esperar a que la placa termine. */
function cost(it: Item) {
  const pixel = new Uint8Array(4);
  let best = Infinity;
  for (let i = 0; i < 3; i++) {
    const t = performance.now();
    draw(it, 0, true);
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, null);
    gl!.readPixels(0, 0, 1, 1, gl!.RGBA, gl!.UNSIGNED_BYTE, pixel);
    best = Math.min(best, performance.now() - t);
  }
  return best;
}

async function start(it: Item) {
  try {
    if (!gl || !it.out) throw new Error('sin WebGL2');
    const fx = await create(gl, it.spec);
    if (!items.has(it.id)) return fx.free?.();
    it.fx = fx;
    it.ms = cost(it);
    // Una demora suelta puede ser de otra cosa: se confirma antes de bajar la calidad.
    if (it.ms > BUDGET) {
      await new Promise(r => setTimeout(r, 120));
      it.ms = Math.min(it.ms, cost(it));
    }
    while (it.ms > BUDGET && it.fit * fx.scale > fx.min) {
      it.fit = Math.max(fx.min / fx.scale, it.fit * Math.max(0.5, Math.sqrt(BUDGET / it.ms)));
      it.ms = cost(it);
    }
    if (it.ms > BUDGET * 4) throw new Error(`${it.spec.kind}: ${it.ms.toFixed(1)} ms por cuadro`);
    draw(it, 0);
    scope.postMessage({ id: it.id, live: true, gpu });
    wake();
  } catch {
    it.fx?.free?.();
    it.fx = undefined;
    scope.postMessage({ id: it.id, live: false });
  }
}

// De a uno: compilar todo junto se notaría.
let queue = Promise.resolve();
const enqueue = (it: Item) => void (queue = queue.then(() => (items.has(it.id) ? start(it) : undefined)));

// El sistema puede quitarle la placa a la página (celular en segundo plano): al volver se arma de nuevo.
surface.addEventListener('webglcontextlost', e => {
  e.preventDefault();
  for (const it of items.values()) it.fx = undefined;
});
surface.addEventListener('webglcontextrestored', () => {
  forget();
  items.forEach(enqueue);
});

scope.onmessage = ({ data: m }) => {
  if (m.do === 'run') {
    running = m.on;
    const now = performance.now();
    for (const it of items.values()) it.last = now;
    if (running) wake();
    return;
  }
  if (m.do === 'add') {
    const { id, spec, canvas, w, h } = m;
    const it: Item = { id, spec, canvas, out: canvas.getContext('2d', { alpha: spec.kind !== 'rays' })!, w, h, fit: 1, ms: 0, on: false, last: 0 };
    items.set(id, it);
    enqueue(it);
    return;
  }
  const it = items.get(m.id);
  if (!it) return;
  if (m.do === 'drop') {
    items.delete(m.id);
    it.fx?.free?.();
  } else if (m.do === 'show') {
    if (m.on && !it.on) it.last = performance.now();
    it.on = m.on;
    if (m.on) wake();
  } else if (m.do === 'size') {
    Object.assign(it, { w: m.w, h: m.h });
    if (it.fx) draw(it, 0);
  } else if (m.do === 'tint') it.fx?.tint?.(m.hex);
  else it.fx?.aim?.(m.x, m.y);
};
