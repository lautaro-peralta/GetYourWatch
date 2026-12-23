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
    if (data.gpu !== undefined) document.documentElement.classList.toggle('fx-gpu', data.gpu);
    waiting.get(data.id)?.(data.live);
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
  const id = ++ids;
  const canvas = document.createElement('canvas');
  host.append(canvas);
  const size = () => ({ id, w: canvas.clientWidth || 1, h: canvas.clientHeight || 1 });
  const surface = canvas.transferControlToOffscreen();
  waiting.set(id, tell);
  send({ do: 'add', spec, canvas: surface, ...size() }, [surface]);

  const resized = new ResizeObserver(() => send({ do: 'size', ...size() }));
  resized.observe(canvas);
  const seen = new IntersectionObserver(([e]) => send({ do: 'show', id, on: e.isIntersecting }));
  seen.observe(host);

  // Los rayos se inclinan apenas hacia el mouse.
  let last: PointerEvent;
  let frame = 0;
  const move = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' || calm) return;
    last = e;
    frame ||= requestAnimationFrame(() => {
      frame = 0;
      send({ do: 'aim', id, x: last.clientX / innerWidth, y: last.clientY / innerHeight });
    });
  };
  if (spec.kind === 'rays') window.addEventListener('pointermove', move, { passive: true });

  return {
    tint: (hex: string) => send({ do: 'tint', id, hex }),
    stop() {
      cancelAnimationFrame(frame);
      resized.disconnect();
      seen.disconnect();
      window.removeEventListener('pointermove', move);
      waiting.delete(id);
      send({ do: 'drop', id });
      canvas.remove();
    },
  };
}
