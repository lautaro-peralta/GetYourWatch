import { METAL } from '../../fx/specs';
import { useHydrated } from '../../lib/use-hydrated';
import Fx from './Fx';

/* Pieza de metal líquido. Si el equipo no puede con el efecto queda la imagen, con un reflejo que la
   cruza cada tanto (.glint en index.css). */
export default function Metal({ name, width, height, className = '', delay = 0 }: { name: keyof typeof METAL; width: number; height: number; className?: string; delay?: number }) {
  const ready = useHydrated();
  const src = `./img/fx/${name}.webp`;
  const shape = `url(${src})`;
  return (
    <Fx spec={METAL[name]} className={`relative overflow-x-clip ${className}`}>
      {live => (
        <>
          {ready && <img src={src} alt="" width={width} height={height} loading="lazy" decoding="async" className="h-full w-full" />}
          {live === false && <span className="glint" style={{ '--d': `${delay}s`, maskImage: shape, WebkitMaskImage: shape } as React.CSSProperties} />}
        </>
      )}
    </Fx>
  );
}
