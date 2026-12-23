import { useRef, type PointerEvent, type ReactNode } from 'react';

/* Tarjeta con una luz que sigue al mouse. La luz es un degradé ya dibujado que se corre por detrás:
   se ve entera en el filo de 1 px y apenas a través del cuerpo. Mover el mouse no repinta la tarjeta. */
export default function SpotlightCard({ className = '', children }: { className?: string; children: ReactNode }) {
  const light = useRef<HTMLSpanElement>(null);
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    light.current!.style.transform = `translate(${e.clientX - r.left}px, ${e.clientY - r.top}px)`;
  };
  return (
    <div onPointerMove={move} className="spot group h-full rounded-3xl">
      <span ref={light} className="spot-light" aria-hidden="true" />
      <div className={`spot-body h-full rounded-[inherit] ${className}`}>{children}</div>
    </div>
  );
}
