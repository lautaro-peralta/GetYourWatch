import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import LiquidChrome from '../reactbits/LiquidChrome';

const CHROME = '#f4f4f5';
const EXIT_MS = 850; // igual que la transición de clip-path en index.css

/* Un solo LiquidChrome para todos los botones: un único contexto WebGL que se
   mueve al botón claro (.btn-chrome) que tiene el mouse encima; los de vidrio
   tienen su propio efecto en CSS. Entra como una gota que se
   expande desde el punto donde entró el cursor y, al salir, se encoge hacia
   donde salió antes de volver al depósito fuera de pantalla (donde se pausa).
   Un botón puede pedir otro tono con data-liquid="#hex" (WhatsApp: verde).
   Solo con mouse: en pantallas táctiles no hay hover y no se monta nada. */
export default function HoverChrome() {
  const [host] = useState(() => {
    const el = document.createElement('span');
    el.className = 'btn-liquid';
    el.setAttribute('aria-hidden', 'true');
    return el;
  });
  const [color, setColor] = useState(CHROME);
  const [enabled] = useState(
    () =>
      window.matchMedia('(hover: hover) and (pointer: fine)').matches &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );

  useEffect(() => {
    if (!enabled) return;
    const park = document.createElement('div');
    park.style.cssText = 'position:fixed;left:-10000px;top:0;width:160px;height:44px;pointer-events:none;';
    document.body.appendChild(park);
    park.appendChild(host);

    let current: HTMLElement | null = null;
    let leaving: number | undefined;

    const aim = (btn: HTMLElement, e: PointerEvent) => {
      const r = btn.getBoundingClientRect();
      btn.style.setProperty('--lx', `${e.clientX - r.left}px`);
      btn.style.setProperty('--ly', `${e.clientY - r.top}px`);
    };

    const onOver = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const btn = (e.target as Element | null)?.closest?.<HTMLElement>('.btn-chrome, .btn[data-liquid]');
      if (!btn || btn === current || (btn as HTMLButtonElement).disabled) return;
      window.clearTimeout(leaving);
      current?.classList.remove('is-liquid');
      current = btn;
      setColor(btn.dataset.liquid ?? CHROME);
      aim(btn, e);
      btn.prepend(host);
      void host.offsetWidth; // fija el estado inicial (círculo en 0) antes de animar
      requestAnimationFrame(() => {
        if (current === btn) btn.classList.add('is-liquid');
      });
    };

    const onOut = (e: PointerEvent) => {
      const btn = current;
      if (!btn) return;
      const to = e.relatedTarget as Node | null;
      if (to && btn.contains(to)) return;
      aim(btn, e);
      btn.classList.remove('is-liquid');
      current = null;
      leaving = window.setTimeout(() => {
        if (!current) park.appendChild(host);
      }, EXIT_MS);
    };

    document.addEventListener('pointerover', onOver);
    document.addEventListener('pointerout', onOut);
    return () => {
      window.clearTimeout(leaving);
      document.removeEventListener('pointerover', onOver);
      document.removeEventListener('pointerout', onOut);
      current?.classList.remove('is-liquid');
      park.remove();
    };
  }, [enabled, host]);

  if (!enabled) return null;
  return createPortal(
    <LiquidChrome
      color={color}
      speed={0.3}
      amplitude={0.16}
      frequencyX={1.1}
      frequencyY={1.1}
      detail={2}
      exposure={1.7}
      intro={false}
      interactive
    />,
    host
  );
}
