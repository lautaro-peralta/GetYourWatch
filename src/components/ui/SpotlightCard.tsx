import { useEffect, useRef, type ReactNode } from 'react';
import { covered } from '../../lib/overlay';

/* Tarjeta con una luz que sigue al mouse: se enciende un poco antes de que llegue, lo acompaña con un
   leve retraso y da un destello al apretar. La luz es un degradé que se corre por detrás: se ve entera
   en el filo de 1 px y apenas a través del cuerpo. Una sola escucha atiende a todas las tarjetas. */

interface Card { root: HTMLElement; light: HTMLElement; x: number; y: number; on: number; flare: number }

const NEAR = 80; // px desde el borde donde empieza a encenderse
const cards = new Set<Card>();
const at = { x: 0, y: 0, in: false, down: false };
let focus: Element | null = null;
let frame = 0;
let last = 0;
let listening: AbortController;

function tick(now: number) {
  frame = 0;
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const toward = (from: number, to: number, seconds: number) => (Math.abs(to - from) < 0.002 ? to : from + (to - from) * (1 - Math.exp(-dt / seconds)));
  const spot = focus?.getBoundingClientRect();
  // Primero se mide todo y después se escribe, para no obligar al navegador a recalcular en el medio.
  const boxes = [...cards].map(c => [c, c.root.getBoundingClientRect()] as const);
  let moving = false;
  for (const [c, r] of boxes) {
    const held = spot && c.root.contains(focus);
    const x = (held ? spot.left + spot.width / 2 : at.x) - r.left;
    const y = (held ? spot.top + spot.height / 2 : at.y) - r.top;
    const gap = Math.hypot(Math.max(0, -x, x - r.width), Math.max(0, -y, y - r.height));
    const goal = held ? 1 : at.in ? Math.max(0, 1 - gap / NEAR) ** 2 : 0;
    const press = at.down && at.in && !gap ? 1 : 0;
    if (!goal && !c.on) continue;
    if (c.on < 0.02) Object.assign(c, { x, y });
    c.x = toward(c.x, x, 0.08);
    c.y = toward(c.y, y, 0.08);
    c.on = toward(c.on, goal, goal > c.on ? 0.1 : 0.2);
    c.flare = toward(c.flare, press, press ? 0.05 : 0.2);
    c.light.style.transform = `translate(${c.x.toFixed(1)}px, ${c.y.toFixed(1)}px) scale(${(4 * (1 + 0.2 * c.flare)).toFixed(3)})`;
    c.light.style.opacity = String(c.on * (0.58 + 0.42 * c.flare));
    moving ||= c.on !== goal || c.flare !== press || Math.abs(c.x - x) + Math.abs(c.y - y) > 0.1;
  }
  if (moving) wake();
}

function wake() {
  if (frame) return;
  frame = requestAnimationFrame(now => {
    if (now - last > 100) last = now - 16;
    tick(now);
  });
}

function listen() {
  listening = new AbortController();
  const on = { signal: listening.signal, passive: true };
  const mouse = (down?: boolean) => (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' || covered()) return;
    Object.assign(at, { x: e.clientX, y: e.clientY, in: true, down: down ?? at.down });
    wake();
  };
  window.addEventListener('pointermove', mouse(), on);
  window.addEventListener('pointerdown', mouse(true), on);
  window.addEventListener('pointerup', mouse(false), on);
  window.addEventListener('scroll', () => at.in && wake(), on);
  document.documentElement.addEventListener('pointerleave', () => ((at.in = at.down = false), wake()), on);
  // Con el teclado, la luz va al botón o enlace enfocado.
  document.addEventListener('focusin', e => ((focus = (e.target as Element).matches(':focus-visible') ? (e.target as Element) : null), wake()), on);
  document.addEventListener('focusout', () => ((focus = null), wake()), on);
}

export default function SpotlightCard({ className = '', children }: { className?: string; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const light = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!matchMedia('(hover: hover)').matches) return;
    const card: Card = { root: root.current!, light: light.current!, x: 0, y: 0, on: 0, flare: 0 };
    if (!cards.size) listen();
    cards.add(card);
    return () => {
      cards.delete(card);
      if (!cards.size) listening.abort();
    };
  }, []);
  return (
    <div ref={root} className="spot group h-full rounded-3xl">
      <span ref={light} className="spot-light" aria-hidden="true" />
      <div className={`spot-body h-full ${className}`}>{children}</div>
    </div>
  );
}
