import { Watch } from 'lucide-react';
import type { Product } from '../../data/catalog';
import { avifSet } from '../../lib/images';

// Ancho de la foto en las grillas de tarjetas (1, 2 o 3 columnas).
const CARD = '(min-width: 1024px) 360px, (min-width: 640px) 50vw, 100vw';

export default function WatchImage({ p, className = '', sizes = CARD, eager = false }: { p: Product; className?: string; sizes?: string; eager?: boolean }) {
  return (
    <div className={`relative overflow-hidden bg-black ${className}`}>
      {p.image ? (
        <picture className="contents">
          <source type="image/avif" srcSet={avifSet(p.image)} sizes={sizes} />
          <img
            src={p.image}
            alt={`${p.brand} ${p.line} ${p.ref}`}
            loading={eager ? 'eager' : 'lazy'}
            decoding="async"
            className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
          />
        </picture>
      ) : (
        <div className="grid h-full w-full place-items-center bg-[radial-gradient(circle_at_50%_40%,#1d1d23,#050507_70%)]">
          <div className="flex flex-col items-center gap-2 text-chrome-500">
            <Watch className="h-10 w-10" strokeWidth={1} />
            <span className="font-mono text-[10px] tracking-widest">FOTO PENDIENTE</span>
          </div>
        </div>
      )}
    </div>
  );
}
