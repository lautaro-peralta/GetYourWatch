import { useLayoutEffect, useRef, useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import { MetallicPaint } from '../effects';
import Deferred from './Deferred';

/* Convierte un ícono de lucide en una pieza de metal líquido.
   Se dibuja el ícono oculto, se toma su SVG y se le pasa a MetallicPaint,
   que necesita una silueta: el trazo se engrosa para que tenga volumen. */
export default function MetalIcon({ icon: Icon, paused = false, className = '' }: { icon: LucideIcon; paused?: boolean; className?: string }) {
  const holder = useRef<HTMLSpanElement>(null);
  const [src, setSrc] = useState<string>();

  useLayoutEffect(() => {
    const svg = holder.current?.querySelector('svg');
    if (!svg) return;
    const markup = new XMLSerializer().serializeToString(svg).replace(/currentColor/g, '#000');
    setSrc(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`);
  }, [Icon]);

  return (
    <div className={className} aria-hidden="true">
      <span ref={holder} className="hidden">
        <Icon width={240} height={240} strokeWidth={2.6} />
      </span>
      <Deferred near>
        {src && <MetallicPaint imageSrc={src} resolution={512} scale={0.9} speed={0.5} density={2.2} dispersion={0.12} mouseTilt={0.3} paused={paused} />}
      </Deferred>
    </div>
  );
}
