import { useLayoutEffect, useRef, type HTMLAttributes, type PointerEvent, type ReactNode } from 'react';

/** Lleva el resaltado a la opción. Si estaba apagado aparece en el lugar, sin venir volando desde la última. */
function place(list: HTMLElement, light: HTMLElement, i: number) {
  // Con lugar de sobra, el dedo recorre las opciones; si la lista es más larga que su caja, la mueve.
  list.style.touchAction = list.scrollHeight > list.clientHeight + 1 ? 'pan-y' : 'none';
  const el = list.querySelector<HTMLElement>(`[data-i="${i}"]`);
  const s = light.style;
  if (!el?.offsetHeight) return void (s.opacity = '0');
  const lit = s.opacity === '1';
  if (!lit) s.transition = 'none';
  s.transform = `translateY(${el.offsetTop}px)`;
  s.height = `${el.offsetHeight}px`;
  if (!lit) {
    void light.offsetHeight;
    s.transition = '';
  }
  s.opacity = '1';
}

/* Opciones con un resaltado que se desliza de una a otra: sigue al mouse, al teclado y al dedo. Con el dedo
   se puede apoyar en una, pasar por las demás y soltar en la elegida; si sale de la lista, no elige nada.
   Cada opción es un hijo con data-i. */
export default function SlideList({ active, setActive, onPick, className = '', children, ...rest }: {
  /** Opción resaltada; -1, ninguna. */
  active: number;
  setActive: (i: number) => void;
  onPick: (i: number) => void;
  children: ReactNode;
} & Omit<HTMLAttributes<HTMLDivElement>, 'onPointerDown'>) {
  const list = useRef<HTMLDivElement>(null);
  const light = useRef<HTMLSpanElement>(null);
  const touch = useRef(false);
  const picked = useRef(false);
  const items = () => [...list.current!.querySelectorAll<HTMLElement>('[data-i]')];

  // También cuando la lista toma su tamaño (al abrirse) o lo cambia.
  useLayoutEffect(() => {
    const put = () => place(list.current!, light.current!, active);
    put();
    const size = new ResizeObserver(put);
    size.observe(list.current!);
    return () => size.disconnect();
  }, [active]);

  const at = (e: { clientX: number; clientY: number }) => {
    const box = list.current!.getBoundingClientRect();
    if (e.clientX < box.left - 24 || e.clientX > box.right + 24 || e.clientY < box.top || e.clientY > box.bottom) return -1;
    return items().findIndex(el => {
      const r = el.getBoundingClientRect();
      return e.clientY >= r.top && e.clientY < r.bottom;
    });
  };
  const follow = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' && !touch.current) return;
    const i = at(e);
    if (i !== active) setActive(i);
  };

  return (
    <div
      {...rest}
      ref={list}
      className={`slide-list relative select-none ${className}`}
      onPointerDown={e => {
        picked.current = false;
        touch.current = e.pointerType !== 'mouse' && e.isPrimary;
        follow(e);
      }}
      onPointerMove={follow}
      onPointerUp={e => {
        if (!touch.current) return;
        touch.current = false;
        const i = at(e);
        if (i < 0) return setActive(-1);
        picked.current = true;
        onPick(i);
      }}
      onPointerCancel={() => (touch.current = false)}
      onFocusCapture={e => {
        const i = Number(e.target.closest<HTMLElement>('[data-i]')?.dataset.i ?? -1);
        if (i >= 0 && e.target.matches(':focus-visible')) setActive(i);
      }}
      // Mouse, teclado y lectores de pantalla llegan como clic. El que sigue a un toque ya se atendió.
      onClickCapture={e => {
        if (e.ctrlKey || e.metaKey || e.shiftKey) return; // abrir en otra pestaña
        e.preventDefault();
        const i = Number((e.target as Element).closest<HTMLElement>('[data-i]')?.dataset.i ?? -1);
        if (!picked.current && i >= 0) onPick(i);
        picked.current = false;
      }}
    >
      <span ref={light} className="slide-light" aria-hidden="true" />
      {children}
    </div>
  );
}
