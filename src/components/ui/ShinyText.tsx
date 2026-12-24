import { useEffect, useRef } from 'react';
import { covered } from '../../lib/overlay';

/* Texto con un destello que lo cruza cada 7 s (.shiny en index.css). Se mueve una sola cosa, el degradé que
   pinta las letras: con dos capas que se compensan, si el navegador atrasa una las letras se ven dobles.
   Va por pasadas y no en un bucle de CSS para que entre una y otra, fuera de la vista o con algo abierto
   por delante no cueste nada. */
export default function ShinyText({ text, className = '' }: { text: string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const el = ref.current!;
    let seen = false;
    const io = new IntersectionObserver(([e]) => (seen = e.isIntersecting));
    io.observe(el);
    let timer = setTimeout(function pass() {
      if (seen && !covered()) el.animate({ backgroundPosition: ['100% 0', '0% 0'] }, 1540);
      timer = setTimeout(pass, 7000);
    }, 1200);
    return () => {
      clearTimeout(timer);
      io.disconnect();
    };
  }, []);
  return (
    <span ref={ref} className={`shiny ${className}`}>
      {text}
    </span>
  );
}
