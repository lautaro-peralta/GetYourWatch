import { Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { onIdle } from '../../lib/idle';

/* Monta lo decorativo recién cuando la página ya cargó y está libre. Con
   `near`, además espera a que falte poco para que entre en pantalla. */
export default function Deferred({ children, near = false }: { children: ReactNode; near?: boolean }) {
  const mark = useRef<HTMLSpanElement>(null);
  const [on, setOn] = useState(false);

  useEffect(() => {
    let io: IntersectionObserver | undefined;
    const cancel = onIdle(() => {
      const box = mark.current?.parentElement;
      if (!near || !box) return setOn(true);
      io = new IntersectionObserver(
        entries => {
          if (!entries.some(e => e.isIntersecting)) return;
          io?.disconnect();
          setOn(true);
        },
        { rootMargin: '400px' },
      );
      io.observe(box);
    });
    return () => {
      cancel();
      io?.disconnect();
    };
  }, [near]);

  return on ? <Suspense fallback={null}>{children}</Suspense> : <span ref={mark} hidden />;
}
