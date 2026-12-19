import { AnimatePresence, motion } from 'motion/react';
import { X, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { usd, useStore } from '../store';
import WatchImage from './ui/WatchImage';
import { tierFor, WHATSAPP_URL } from '../data/catalog';

export default function CartDrawer() {
  const { cartOpen, setCartOpen, cart, products, removeFromCart, user, promos, notify } = useStore();
  const [code, setCode] = useState('');
  const [applied, setApplied] = useState<string | null>(null);

  const items = products.filter(p => cart.includes(p.id));
  const subtotal = items.reduce((a, p) => a + p.price, 0);
  const tier = user ? tierFor(user.months) : null;
  const promo = promos.find(p => p.code === applied && p.active);
  // Se aplica el mejor descuento, no se acumulan.
  const pct = Math.max(tier?.pct ?? 0, promo?.percent ?? 0);
  const source = pct === 0 ? null : promo && promo.percent >= (tier?.pct ?? 0) ? `Cupón ${promo.code}` : `Nivel ${tier?.name}`;
  const total = subtotal * (1 - pct / 100);

  const apply = () => {
    const c = code.trim().toUpperCase();
    const p = promos.find(x => x.code === c);
    if (!p || !p.active) return notify('Ese cupón no existe o ya venció.');
    if (p.firstPurchaseOnly && user && user.purchases > 0) return notify('Ese cupón es solo para la primera compra.');
    setApplied(c);
    notify(`Cupón ${c} aplicado`);
  };

  const message = encodeURIComponent(
    `Hola! Quiero consultar por:\n${items.map(p => `• ${p.brand} ${p.ref}`).join('\n')}\nTotal estimado: ${usd(total)}${source ? ` (${source})` : ''}`,
  );

  return (
    <AnimatePresence>
      {cartOpen && (
        <>
          <motion.div
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setCartOpen(false)}
          />
          <motion.aside
            role="dialog"
            aria-label="Carrito"
            className="glass fixed inset-y-2 right-2 z-50 flex w-[min(420px,calc(100%-1rem))] flex-col rounded-3xl p-5"
            initial={{ x: '110%' }}
            animate={{ x: 0 }}
            exit={{ x: '110%' }}
            transition={{ type: 'spring', stiffness: 320, damping: 34 }}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl">Tu carrito</h2>
              <button onClick={() => setCartOpen(false)} aria-label="Cerrar" className="rounded-full p-2 hover:bg-white/10">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="-mx-1 mt-4 flex-1 space-y-2 overflow-y-auto px-1">
              <AnimatePresence initial={false}>
              {items.length === 0 && (
                <motion.p
                  key="empty"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1, transition: { delay: 0.25 } }}
                  exit={{ opacity: 0 }}
                  className="py-12 text-center text-sm text-chrome-500"
                >
                  Todavía no agregaste nada.
                </motion.p>
              )}
              {items.map(p => (
                <motion.div
                  key={p.id}
                  layout
                  initial={{ opacity: 0, x: 24 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 40, height: 0, marginTop: 0, paddingTop: 0, paddingBottom: 0 }}
                  transition={{ duration: 0.3, ease: [0.22, 0.8, 0.24, 1] }}
                  className="flex items-center gap-3 overflow-hidden rounded-2xl bg-white/[0.04] p-2 ring-1 ring-white/10"
                >
                  <WatchImage p={p} className="h-16 w-16 shrink-0 rounded-xl" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm text-chrome-100">{p.brand} {p.line}</p>
                    <p className="font-mono text-xs text-chrome-500">{p.ref}</p>
                  </div>
                  <p className="text-sm tabular-nums">{usd(p.price)}</p>
                  <button onClick={() => removeFromCart(p.id)} aria-label={`Quitar ${p.ref}`} className="rounded-full p-2 text-chrome-500 transition-colors duration-300 hover:text-chrome-100">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </motion.div>
              ))}
              </AnimatePresence>
            </div>

            {items.length > 0 && (
              <div className="mt-4 space-y-3 border-t border-white/10 pt-4 text-sm">
                <div className="flex gap-2">
                  <input
                    value={code}
                    onChange={e => setCode(e.target.value)}
                    placeholder="Cupón"
                    aria-label="Cupón de descuento"
                    className="flex-1 rounded-full bg-white/5 px-4 py-2 uppercase ring-1 ring-white/10 outline-none placeholder:normal-case placeholder:text-chrome-500 focus:ring-white/30"
                  />
                  <button onClick={apply} className="btn btn-glass">Aplicar</button>
                </div>
                <Row k="Subtotal" v={usd(subtotal)} />
                {pct > 0 && <Row k={`${source} · ${pct}%`} v={`− ${usd(subtotal - total)}`} />}
                <Row k="Total" v={usd(total)} strong />
                <a
                  href={`${WHATSAPP_URL}?text=${message}`}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-lg btn-chrome w-full"
                >
                  Cerrar la compra por WhatsApp
                </a>
                <p className="text-center text-xs text-chrome-500">Te confirmamos stock y forma de pago en el momento.</p>
              </div>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}

const Row = ({ k, v, strong }: { k: string; v: string; strong?: boolean }) => (
  <div className={`flex justify-between ${strong ? 'font-display text-lg text-chrome-100' : 'text-chrome-400'}`}>
    <span>{k}</span>
    <span className="tabular-nums">{v}</span>
  </div>
);
