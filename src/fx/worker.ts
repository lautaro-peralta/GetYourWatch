import { create, forget, type Effect, type Spec } from './effects';

/* Dibuja todos los efectos fuera del hilo de la página: por más que un shader tarde, los botones y el
   scroll no se enteran. Solo trabaja en lo que se ve y con tres reglas para no estorbarle a la placa de
   video, que es la misma que arma la página:
   - un cuadro a la vez: hasta que no termina el anterior no se le pide otro, así nunca se le junta trabajo;
   - lo lento (casi todo) va a 30 por segundo y todo en el mismo cuadro: la pantalla se rearma una vez, no
     una por efecto. Solo lo que responde al mouse va a la par de la pantalla;
   - si los cuadros llegan tarde de seguido, baja un escalón (EASE); cuando afloja, vuelve a subir. */

export type ToWorker =
  | { do: 'add'; id: number; spec: Spec; canvas: OffscreenCanvas; w: number; h: number; card?: number[] }
  | { do: 'size'; id: number; w: number; h: number; card?: number[] }
  | { do: 'show'; id: number; on: boolean }
  | { do: 'aim'; id: number; x: number; y: number; tap?: boolean }
  | { do: 'tint'; id: number; hex: string }
  | { do: 'drop'; id: number }
  | { do: 'run'; on: boolean };
/** glass: si a la placa le alcanza para los desenfoques de la página. */
export type FromWorker = { id: number; live: boolean } | { glass: boolean };

type GL = WebGL2RenderingContext;
interface Item { id: number; spec: Spec; canvas: OffscreenCanvas; gl: GL | null; out?: OffscreenCanvasRenderingContext2D | null; fx?: Effect; w: number; h: number; card?: number[]; on: boolean; last: number }

// El proyecto compila con los tipos de la página; del Worker solo hacen falta estos.
const scope = self as unknown as {
  postMessage: (m: FromWorker) => void;
  onmessage: (e: MessageEvent<ToWorker>) => void;
  requestAnimationFrame?: (run: (now: number) => void) => number;
};
const items = new Map<number, Item>();
const open = (canvas: OffscreenCanvas, alpha = true) => canvas.getContext('webgl2', { alpha, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' });

/* Los efectos chicos se dibujan acá y se copian a su lienzo: uno propio para cada uno no sirve, porque
   Chrome permite 4 por Worker y apaga los más viejos. Los dos grandes sí dibujan directo en el suyo:
   copiarlos costaba más que dibujarlos. */
const surface = new OffscreenCanvas(1, 1);
const shared = open(surface);

const info = shared?.getExtension('WEBGL_debug_renderer_info');
/** Sin placa de video dibuja el procesador, el mismo que mueve la página. */
const gpu = !/swiftshader|llvmpipe|software|basic render/i.test(shared?.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : shared.RENDERER) ?? 'software');

/** Escalones de resolución. En el segundo, la página además cambia los desenfoques por fondos lisos. */
const EASE = [1, 0.8, 0.65, 0.5];
const BEST = gpu ? 0 : 2;
let ease = BEST;
let strain = 0;
/** Subidas que quedan: al cargar todo compite, y ese apuro no tiene que durar toda la visita. */
let retries = 2;
let since = 0;

let running = true;
let frame = 0;
let beat = 0;
let sent = 0;
let pending: [GL, WebGLSync][] = [];

const wake = () => void (frame ||= scope.requestAnimationFrame?.(tick) ?? Number(setTimeout(() => tick(performance.now()), 16)));

function draw(it: Item, dt: number) {
  const { w, h, canvas, out, card } = it;
  const scale = Math.max(it.fx!.min, it.fx!.scale * EASE[ease]);
  const W = Math.max(1, Math.round(w * scale));
  const H = Math.max(1, Math.round(h * scale));
  if (canvas.width !== W || canvas.height !== H) Object.assign(canvas, { width: W, height: H });
  if (out && (surface.width < W || surface.height < H)) Object.assign(surface, { width: Math.max(surface.width, W), height: Math.max(surface.height, H) });
  it.fx!.draw({ w, h, W, H, scale, dt, card });
  if (!out) return;
  out.globalCompositeOperation = 'copy';
  out.drawImage(surface, 0, surface.height - H, W, H, 0, 0, W, H);
}

/** ¿La placa ya terminó el cuadro anterior? Se le pregunta sin esperarla. */
function done(now: number) {
  if (!pending.length) return true;
  const late = now - sent;
  pending = pending.filter(([gl, mark]) => {
    if (late < 500 && !gl.isContextLost() && gl.getSyncParameter(mark, gl.SYNC_STATUS) !== gl.SIGNALED) return true;
    gl.deleteSync(mark);
    return false;
  });
  if (pending.length) return false;
  strain += ((late > 28 ? 1 : 0) - strain) * 0.06;
  if (strain > 0.5) {
    if (ease < EASE.length - 1) shift(ease + 1, now);
    // Si ni en el último escalón alcanza, quedan las imágenes fijas.
    else if (late > 100) items.forEach(stop);
  } else if (ease > BEST && retries && strain < 0.02 && now - since > 8000) {
    retries--;
    shift(ease - 1, now);
  }
  return true;
}

function shift(to: number, now: number) {
  if ((ease < 2) !== (to < 2)) scope.postMessage({ glass: to < 2 });
  ease = to;
  strain = 0;
  since = now;
}

function stop(it: Item) {
  it.fx?.free?.();
  it.fx = undefined;
  scope.postMessage({ id: it.id, live: false });
}

function tick(now: number) {
  frame = 0;
  const seen = [...items.values()].filter(it => it.on && it.fx && (running || it.fx.entering?.()));
  if (!seen.length) return;
  wake();
  if (!done(now)) return;
  const slow = now - beat >= (gpu ? 29 : 62);
  const due = seen.filter(it => slow || (it.fx!.lively?.() && now - it.last >= (gpu ? 12 : 29)));
  if (!due.length) return;
  if (slow) beat = now;
  // Del tamaño justo para lo que se está viendo: es lo que se copia en cada dibujo.
  const small = seen.filter(it => it.out);
  const width = Math.max(1, ...small.map(it => it.canvas.width));
  const height = Math.max(1, ...small.map(it => it.canvas.height));
  if (surface.width !== width || surface.height !== height) Object.assign(surface, { width, height });
  for (const it of due) {
    draw(it, Math.min(now - it.last, 100) / 1000);
    it.last = now;
  }
  sent = now;
  for (const gl of new Set(due.map(it => it.gl!))) {
    pending.push([gl, gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)!]);
    gl.flush();
  }
}

async function start(it: Item) {
  try {
    if (!it.gl) throw new Error('sin WebGL2');
    const fx = await create(it.gl, it.spec);
    if (!items.has(it.id)) return fx.free?.();
    it.fx = fx;
    draw(it, 0);
    scope.postMessage({ id: it.id, live: true });
    wake();
  } catch {
    stop(it);
  }
}

// De a uno: compilar todo junto se notaría.
let queue = Promise.resolve();
const enqueue = (it: Item) => void (queue = queue.then(() => (items.has(it.id) ? start(it) : undefined)));

// El sistema puede quitarle la placa a la página (celular en segundo plano): al volver se arma de nuevo.
function guard(canvas: OffscreenCanvas, gl: GL | null, mine: () => Item[]) {
  canvas.addEventListener('webglcontextlost', e => {
    e.preventDefault();
    for (const it of mine()) it.fx = undefined;
  });
  canvas.addEventListener('webglcontextrestored', () => {
    if (gl) forget(gl);
    mine().forEach(enqueue);
  });
}
guard(surface, shared, () => [...items.values()].filter(it => it.gl === shared));
scope.postMessage({ glass: gpu });

scope.onmessage = ({ data: m }) => {
  if (m.do === 'run') {
    running = m.on;
    const now = performance.now();
    for (const it of items.values()) it.last = now;
    if (running) wake();
    return;
  }
  if (m.do === 'add') {
    const { id, spec, canvas, w, h, card } = m;
    const direct = spec.kind === 'chrome' ? !!spec.waves : spec.kind === 'metal' && !!spec.large;
    const it: Item = { id, spec, canvas, gl: shared, w, h, card, on: false, last: 0 };
    if (direct) {
      it.gl = open(canvas, spec.kind !== 'chrome');
      guard(canvas, it.gl, () => (items.has(id) ? [it] : []));
    } else it.out = canvas.getContext('2d', { alpha: spec.kind !== 'rays' });
    items.set(id, it);
    enqueue(it);
    return;
  }
  const it = items.get(m.id);
  if (!it) return;
  if (m.do === 'drop') {
    items.delete(m.id);
    if (it.gl === shared) it.fx?.free?.();
    else it.gl?.getExtension('WEBGL_lose_context')?.loseContext(); // libera su lugar entre los 4
  } else if (m.do === 'show') {
    if (m.on && !it.on) it.last = performance.now();
    it.on = m.on;
    if (m.on) wake();
  } else if (m.do === 'size') {
    Object.assign(it, { w: m.w, h: m.h, card: m.card });
    if (it.fx) draw(it, 0);
  } else if (m.do === 'tint') it.fx?.tint?.(m.hex);
  else {
    it.fx?.aim?.(m.x, m.y, m.tap);
    if (it.on) wake();
  }
};
