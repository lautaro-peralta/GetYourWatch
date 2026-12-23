import { useEffect, useState } from 'react';
import * as m from 'motion/react-m';
import { AnimatePresence, useAnimationControls } from 'motion/react';
import { Check, Copy, Scissors } from 'lucide-react';

/* Cupón de bienvenida con forma de ticket recortable. Al tocarlo copia el
   código y el talón hace un pequeño tirón, como si se empezara a cortar. */
export default function Coupon({ code, pct, onCopied }: { code: string; pct: number; onCopied: (ok: boolean) => void }) {
  const [copied, setCopied] = useState(false);
  const stub = useAnimationControls();

  useEffect(() => {
    if (!copied) return;
    const t = window.setTimeout(() => setCopied(false), 2200);
    return () => window.clearTimeout(t);
  }, [copied]);

  const copy = async () => {
    let ok = true;
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      ok = false;
    }
    onCopied(ok);
    setCopied(true);
    stub.start({
      rotate: [0, 7, -2, 0],
      x: [0, 7, -1, 0],
      transition: { duration: 0.45, ease: [0.22, 0.8, 0.24, 1] },
    });
  };

  return (
    <m.button
      type="button"
      onClick={copy}
      aria-label={`Copiar el código ${code}: ${pct}% de descuento en tu primera compra`}
      initial={{ rotate: -2.5 }}
      whileHover={{ rotate: 0, y: -2 }}
      transition={{ type: 'spring', stiffness: 260, damping: 20 }}
      className="coupon ml-1 flex items-stretch rounded-xl text-left"
    >
      <span className="flex flex-col justify-center py-2 pl-5 pr-3.5">
        <span className="text-[9px] font-bold uppercase tracking-[0.2em] text-zinc-700">1.ª compra</span>
        <span className="font-display text-2xl font-semibold leading-none tracking-tight">{pct}% OFF</span>
      </span>
      <span className="coupon-cut relative self-stretch" aria-hidden="true">
        <Scissors className="absolute -top-2.5 left-1/2 h-3 w-3 -translate-x-1/2 -rotate-90 text-zinc-700" />
      </span>
      <m.span animate={stub} style={{ originX: 0, originY: 0.5 }} className="flex flex-col justify-center py-2 pl-3.5 pr-5">
        <span className="text-[9px] font-bold uppercase tracking-[0.2em] text-zinc-700">Código</span>
        <span className="relative grid">
          <AnimatePresence mode="wait" initial={false}>
            <m.span
              key={copied ? 'ok' : 'code'}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
              className="flex items-center gap-2 font-mono text-sm font-semibold"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5" /> Copiado
                </>
              ) : (
                <>
                  {code} <Copy className="h-3.5 w-3.5 text-zinc-700" />
                </>
              )}
            </m.span>
          </AnimatePresence>
        </span>
      </m.span>
    </m.button>
  );
}
