import type { Spec } from './effects';
import type { FromWorker, ToWorker } from './worker';

export type { Spec };

/* Lado de la página: crea el Worker, le entrega los lienzos y le avisa qué se ve y dónde está el mouse. */

let worker: Worker | null | undefined;
let ids = 0;
let calm = false;
const waiting = new Map<number, (live: boolean) => void>();
const send = (m: ToWorker, move: Transferable[] = []) => worker?.postMessage(m, move);

const fail = () => {
  worker?.terminate();
  worker = null;
  for (const tell of waiting.values()) tell(false);
};

function open() {
  if (worker !== undefined) return worker;
  // Sin soporte, o si la persona pidió menos movimiento, quedan las imágenes fijas.
  if (!('transferControlToOffscreen' in HTMLCanvasElement.prototype) || matchMedia('(prefers-reduced-motion: reduce)').matches) return (worker = null);
  worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data }: MessageEvent<FromWorker>) => {
    if ('glass' in data) document.documentElement.classList.toggle('fx-gpu', data.glass);
    else waiting.get(data.id)?.(data.live);
  };
  worker.onerror = fail;
  document.addEventListener('visibilitychange', sync);
  return worker;
}

const sync = () => send({ do: 'run', on: !calm && document.visibilityState === 'visible' });

/** Con un cartel abierto nada se mueve detrás. */
export function setCalm(on: boolean) {
  calm = on;
  sync();
}

/** Pone un efecto en vivo dentro de `host`. `tell` avisa si anda (true) o si quedan las imágenes fijas (false). */
export function stage(host: HTMLElement, spec: Spec, tell: (live: boolean) => void) {
  if (!open()) {
    tell(false);
    return { tint: () => {}, stop: () => {} };
  }
  if (spec.kind === 'metal') spec = { ...spec, map: new URL(spec.map, document.baseURI).href };
  const waves = spec.kind === 'chrome' && spec.waves;
  const id = ++ids;
  const canvas = document.createElement('canvas');
  host.append(canvas);
  // El vidrio que va encima del cromo lo dibuja el mismo efecto: le hace falta saber dónde está.
  const glass = waves ? host.parentElement!.querySelector('.glass-frost') : null;
  const size = () => {
    const at = canvas.getBoundingClientRect();
    const on = glass?.getBoundingClientRect();
    return {
      id, w: canvas.clientWidth || 1, h: canvas.clientHeight || 1,
      card: on && [on.left - at.left, on.top - at.top, on.width, on.height, parseFloat(getComputedStyle(glass!).borderTopLeftRadius)],
    };
  };
  const surface = canvas.transferControlToOffscreen();
  waiting.set(id, tell);
  send({ do: 'add', spec, canvas: surface, ...size() }, [surface]);

  const resized = new ResizeObserver(() => send({ do: 'size', ...size() }));
  resized.observe(canvas);
  if (glass) resized.observe(glass);
  let visible = false;
  const seen = new IntersectionObserver(([e]) => send({ do: 'show', id, on: (visible = e.isIntersecting) }));
  seen.observe(host);

  // Los rayos se inclinan apenas hacia el mouse; en el cromo del cartel deja olas (también el dedo).
  const aim = (e: PointerEvent) => {
    if (calm || !visible || (!waves && e.pointerType !== 'mouse')) return;
    const at = waves ? canvas.getBoundingClientRect() : { left: 0, top: 0, width: innerWidth, height: innerHeight };
    send({ do: 'aim', id, x: (e.clientX - at.left) / at.width, y: (e.clientY - at.top) / at.height, tap: e.type === 'pointerdown' });
  };
  const away = (e: PointerEvent) => {
    if (visible && (e.type === 'pointerleave' || e.pointerType !== 'mouse')) send({ do: 'aim', id, x: -1, y: -1 });
  };
  const root = document.documentElement;
  if (spec.kind === 'rays' || waves) window.addEventListener('pointermove', aim, { passive: true });
  if (waves) {
    window.addEventListener('pointerdown', aim, { passive: true });
    for (const end of ['pointerup', 'pointercancel'] as const) window.addEventListener(end, away, { passive: true });
    root.addEventListener('pointerleave', away);
  }

  return {
    tint: (hex: string) => send({ do: 'tint', id, hex }),
    stop() {
      resized.disconnect();
      seen.disconnect();
      window.removeEventListener('pointermove', aim);
      window.removeEventListener('pointerdown', aim);
      for (const end of ['pointerup', 'pointercancel'] as const) window.removeEventListener(end, away);
      root.removeEventListener('pointerleave', away);
      waiting.delete(id);
      send({ do: 'drop', id });
      canvas.remove();
    },
  };
}
