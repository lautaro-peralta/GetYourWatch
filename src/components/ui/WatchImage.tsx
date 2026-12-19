import { Watch } from 'lucide-react';
import type { Product } from '../../data/catalog';

export default function WatchImage({ p, className = '' }: { p: Product; className?: string }) {
  return (
    <div className={`relative overflow-hidden bg-black ${className}`}>
      {p.image ? (
        <img
          src={p.image}
          alt={`${p.brand} ${p.line} ${p.ref}`}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
        />
      ) : (
        <div className="grid h-full w-full place-items-center bg-[radial-gradient(circle_at_50%_40%,#1d1d23,#050507_70%)]">
          <div className="flex flex-col items-center gap-2 text-chrome-500">
            <Watch className="h-10 w-10" strokeWidth={1} />
            <span className="font-mono text-[10px] tracking-widest">FOTO PENDIENTE</span>
          </div>
        </div>
      )}
      {p.photo === 'ilustrativa' && p.image && (
        <span className="absolute bottom-2 left-2 rounded-full bg-black/60 px-2 py-0.5 text-[10px] text-chrome-400 backdrop-blur">
          Imagen ilustrativa
        </span>
      )}
    </div>
  );
}
