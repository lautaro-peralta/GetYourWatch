import { useEffect, useRef, useState, type ReactNode } from 'react';
import { onIdle } from '../../lib/idle';
import { stage, type Spec } from '../../fx/stage';

/* Un efecto en vivo. Lo de adentro (`children`) es su primer cuadro como imagen: se ve al instante y
   queda si el equipo no puede con el efecto; `live` le dice en cuál de los tres casos está. */
export default function Fx({ spec, now = false, className = '', children }: { spec: Spec; now?: boolean; className?: string; children?: (live: boolean | undefined) => ReactNode }) {
  const host = useRef<HTMLDivElement>(null);
  const [live, setLive] = useState<boolean>();
  useEffect(() => {
    let stop = () => {};
    const go = () => void ({ stop } = stage(host.current!, spec, setLive));
    if (now) go();
    const cancel = now ? () => {} : onIdle(go);
    return () => {
      cancel();
      stop();
    };
  }, [spec, now]);
  return (
    <div ref={host} className={`fx ${live ? 'is-live' : live === false ? 'is-still' : ''} ${className}`} aria-hidden="true">
      {children?.(live)}
    </div>
  );
}
