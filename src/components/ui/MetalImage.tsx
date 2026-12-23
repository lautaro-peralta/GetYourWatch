import { useHydrated } from '../../lib/use-hydrated';

/* Pieza de metal líquido (public/img/fx) con un reflejo que la cruza cada tanto (.glint en index.css). */
export default function MetalImage({ name, width, height, className = '', delay = 0 }: { name: string; width: number; height: number; className?: string; delay?: number }) {
  const img = useHydrated() && <img src={`./img/fx/${name}.webp`} alt="" width={width} height={height} loading="lazy" decoding="async" className="h-full w-full" />;
  return (
    <div className={`relative ${className}`} style={{ '--d': `${delay}s` } as React.CSSProperties} aria-hidden="true">
      {img}
      <span className="glint">
        <span className="block h-full brightness-200">{img}</span>
      </span>
    </div>
  );
}
