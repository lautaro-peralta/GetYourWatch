import { Suspense, useEffect, useState, type ReactNode } from 'react';
import { onIdle } from '../../lib/idle';
import { scrolling, watchFrames } from '../../lib/motion-budget';

// De a uno: compilar un shader frena la GPU, y varios juntos (o en pleno scroll) se notan.
let turn = Promise.resolve();
const pause = (ms: number) => new Promise<void>(r => setTimeout(r, ms));

/* Monta lo decorativo cuando la página ya cargó y está libre, por turnos y nunca en medio de un scroll. */
export default function Deferred({ children }: { children: ReactNode }) {
  const [on, setOn] = useState(false);

  useEffect(() => {
    let live = true;
    const cancel = onIdle(() => {
      watchFrames();
      turn = turn.then(async () => {
        while (live && scrolling()) await pause(120);
        if (!live) return;
        setOn(true);
        await pause(150);
      });
    });
    return () => {
      live = false;
      cancel();
    };
  }, []);

  return on ? <Suspense fallback={null}>{children}</Suspense> : null;
}
