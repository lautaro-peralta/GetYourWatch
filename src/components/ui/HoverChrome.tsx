import { useEffect } from 'react';
import { BUTTON } from '../../fx/specs';
import { stage } from '../../fx/stage';

const EXIT_MS = 260; // igual que la transición de clip-path en index.css

/* Un solo cromo líquido para todos los botones claros: se muda al que tiene el mouse encima. Entra como
   una gota desde donde entró el cursor y se encoge hacia donde salió. Un botón puede pedir otro tono con
   data-liquid="#hex" (WhatsApp: verde). Solo con mouse: en pantallas táctiles no se baja nada. */
export default function HoverChrome() {
  useEffect(() => {
    if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    const park = document.createElement('div');
    park.style.cssText = 'position:fixed;left:-9999px;top:0;width:160px;height:44px';
    const drop = document.createElement('span');
    drop.className = 'btn-liquid';
    drop.setAttribute('aria-hidden', 'true');
    park.append(drop);
    document.body.append(park);
    // Hasta que el cromo en vivo está listo (o si no anda), los botones usan su imagen.
    let live = false;
    const fx = stage(drop, BUTTON, on => {
      live = on;
      document.documentElement.classList.toggle('fx-buttons', on);
    });

    let current: HTMLElement | null = null;
    let leaving = 0;
    const aim = (button: HTMLElement, e: PointerEvent) => {
      const r = button.getBoundingClientRect();
      button.style.setProperty('--lx', `${e.clientX - r.left}px`);
      button.style.setProperty('--ly', `${e.clientY - r.top}px`);
    };
    const over = (e: PointerEvent) => {
      if (!live || e.pointerType !== 'mouse') return;
      const button = (e.target as Element).closest?.<HTMLElement>('.btn-chrome:not(:disabled), .btn[data-liquid]');
      if (!button || button === current) return;
      clearTimeout(leaving);
      current?.classList.remove('is-liquid');
      current = button;
      fx.tint(button.dataset.liquid ?? '#f4f4f5');
      aim(button, e);
      button.prepend(drop);
      void drop.offsetWidth; // fija la gota en cero antes de animarla
      button.classList.add('is-liquid');
    };
    const out = (e: PointerEvent) => {
      if (!current || current.contains(e.relatedTarget as Node | null)) return;
      aim(current, e);
      current.classList.remove('is-liquid');
      current = null;
      leaving = window.setTimeout(() => park.append(drop), EXIT_MS);
    };
    document.addEventListener('pointerover', over);
    document.addEventListener('pointerout', out);
    return () => {
      clearTimeout(leaving);
      document.removeEventListener('pointerover', over);
      document.removeEventListener('pointerout', out);
      current?.classList.remove('is-liquid');
      document.documentElement.classList.remove('fx-buttons');
      fx.stop();
      drop.remove();
      park.remove();
    };
  }, []);
  return null;
}
