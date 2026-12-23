import { METAL } from '../../fx/specs';
import { useHydrated } from '../../lib/use-hydrated';
import Fx from './Fx';

/* Pieza de metal líquido. Si el equipo no puede con el efecto queda la imagen, con un reflejo que la
   cruza cada tanto (.glint en index.css). */
export default function Metal({ name, width, height, className = '', delay = 0 }: { name: keyof typeof METAL; width: number; height: number; className?: string; delay?: number }) {
  const img = useHydrated() && <img src={`./img/fx/${name}.webp`} alt="" width={width} height={height} loading="lazy" decoding="async" className="h-full w-full" />;
  return (
    <Fx spec={METAL[name]} className={`relative overflow-x-clip ${className}`}>
      {live => (
        <>
          {img}
          {live === false && (
            <span className="glint" style={{ '--d': `${delay}s` } as React.CSSProperties}>
              <span className="block h-full brightness-200">{img}</span>
            </span>
          )}
        </>
      )}
    </Fx>
  );
}
