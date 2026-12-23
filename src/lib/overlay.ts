import { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react';
import { setCalm } from '../fx/stage';

/* Todo lo que se abre por delante (carrito, cuenta, menú, formularios, desplegables) avisa acá. Mientras
   haya algo abierto, lo de atrás no scrollea, no recibe toques ni foco y los efectos quedan quietos. */

/** sheet: tapa todo. menu: deja usar la barra de arriba. dialog: un <dialog> modal, que ya aísla solo. */
type Kind = 'sheet' | 'menu' | 'dialog';
interface Layer { kind: Kind; close?: () => void }

const layers: Layer[] = [];
const listeners = new Set<() => void>();
/** Lo último que tuvo el foco fuera de un cartel: ahí vuelve al cerrar. */
let origin: HTMLElement | null = null;
const has = (...kinds: Kind[]) => layers.some(l => kinds.includes(l.kind));

/** Hay algo abierto por delante. Para los efectos que escuchan el puntero en toda la ventana. */
export const covered = () => layers.length > 0;

/** Dentro de la capa, lo que se puede scrollear sigue andando; cualquier otro arrastre no mueve nada. */
const hold = (e: TouchEvent) => {
  const view = visualViewport;
  // Zoom, o moverse por un cartel que el teclado tapa en parte.
  if (e.touches.length > 1 || (view && (view.scale > 1 || (view.height < innerHeight * 0.85 && !has('menu'))))) return;
  for (let el = e.target as Element | null; el && el !== document.body; el = el.parentElement) {
    if (el.scrollHeight > el.clientHeight && /auto|scroll/.test(getComputedStyle(el).overflowY)) return;
  }
  if (e.cancelable) e.preventDefault();
};
const escape = (e: KeyboardEvent) => {
  const top = layers.at(-1);
  if (e.key !== 'Escape' || !top?.close || e.defaultPrevented) return;
  e.preventDefault();
  top.close();
};

function update() {
  const root = document.documentElement;
  const on = covered();
  if (on !== root.classList.contains('is-covered')) {
    // Si había barra de scroll, se guarda su lugar para que la página no salte.
    root.style.scrollbarGutter = on && innerWidth > root.clientWidth ? 'stable' : '';
    root.classList.toggle('is-covered', on);
    setCalm(on);
    if (on) {
      document.addEventListener('touchmove', hold, { passive: false });
      document.addEventListener('keydown', escape);
      root.dispatchEvent(new PointerEvent('pointerleave')); // las luces que seguían al mouse se apagan
    } else {
      document.removeEventListener('touchmove', hold);
      document.removeEventListener('keydown', escape);
    }
  }
  for (const tell of listeners) tell();
}

/** Mientras `open`, el fondo queda quieto. Escape llama a `close`. El foco va al [data-first] del cartel y, al
    cerrar, vuelve a donde estaba. */
export function useOverlay(open: boolean, kind: Kind, close?: () => void) {
  const latest = useRef(close);
  useEffect(() => {
    latest.current = close;
  });
  useLayoutEffect(() => {
    if (!open) return;
    const layer: Layer = { kind, close: kind === 'dialog' ? undefined : () => latest.current?.() };
    const from = document.activeElement as HTMLElement | null;
    if (kind !== 'dialog' && !from?.closest('[aria-modal=true]')) origin = from;
    layers.push(layer);
    update();
    if (kind === 'sheet') document.querySelector<HTMLElement>('[aria-modal=true] [data-first]')?.focus({ preventScroll: true });
    return () => {
      layers.splice(layers.indexOf(layer), 1);
      update();
      // Un <dialog> devuelve el foco solo. El cuadro de espera es para que `origin` deje de estar inerte.
      if (kind !== 'dialog') requestAnimationFrame(() => {
        const now = document.activeElement;
        // A un campo de texto no vuelve: en el celular reabriría el teclado.
        if (origin?.matches('input')) return;
        if (now === document.body || now?.closest('[aria-modal=true]')) origin?.focus({ preventScroll: true });
      });
    };
  }, [open, kind]);
}

const subscribe = (tell: () => void) => {
  listeners.add(tell);
  return () => void listeners.delete(tell);
};
const no = () => false;
/** Qué partes de la página quedan fuera de uso. */
export const useInert = () => ({
  bar: useSyncExternalStore(subscribe, () => has('sheet'), no),
  page: useSyncExternalStore(subscribe, () => has('sheet', 'menu'), no),
});
