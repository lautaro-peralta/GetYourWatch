import * as m from 'motion/react-m';
import { AnimatePresence } from 'motion/react';
import { X, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useOverlay } from '../lib/overlay';
import { usd, useStore, type Quote } from '../store';
import WatchImage from './ui/WatchImage';
import { WHATSAPP_URL } from '../data/catalog';

export default function CartDrawer() {
  const { cartOpen, setCartOpen, cart, products, removeFromCart, clearCart, user, notify, quote, placeOrder, backend } = useStore();
  const [code, setCode] = useState('');
  const [applied, setApplied] = useState<string | null>(null);
  const [q, setQ] = useState<Quote | null>(null);
  const [sending, setSending] = useState(false);

  useOverlay(cartOpen, 'sheet', () => setCartOpen(false));

  const items = products.filter(p => cart.includes(p.id));
  const key = cart.join(',');

  // El presupuesto (descuento por nivel o cupón, el mejor de los dos) lo calcula la base.
  useEffect(() => {
    if (!cartOpen || cart.length === 0) return setQ(null);
    let live = true;
    quote(cart, applied)
      .then(r => live && setQ(r))
      .catch(() => live && setQ(null));
    return () => {
      live = false;
    };
  }, [cartOpen, key, applied, user?.id, user?.purchases]);

  const subtotal = q?.subtotal ?? items.reduce((a, p) => a + p.price, 0);
  const pct = q?.pct ?? 0;
  const total = q?.total ?? subtotal;
  const source = q?.source ?? null;

  const apply = async () => {
    const c = code.trim().toUpperCase();
    if (!c) return;
    try {
      const r = await quote(cart, c);
      if (r.promoError) return notify(r.promoError);
      setApplied(c);
      setQ(r);
      notify(`Cupón ${c} aplicado`);
    } catch {
      notify('No pudimos validar el cupón. Probá de nuevo.');
    }
  };

  const message = (orderId: number | null, t: number, src: string | null) =>
    encodeURIComponent(
      `Hola! ${orderId ? `Te escribo por el pedido #${orderId}:` : 'Quiero consultar por:'}\n${items.map(p => `• ${p.brand} ${p.ref}`).join('\n')}\nTotal estimado: ${usd(t)}${src ? ` (${src})` : ''}`,
    );

  // Registra el pedido y abre WhatsApp con el número. La pestaña se abre antes de
  // esperar a la base para que el navegador no la bloquee como ventana emergente.
  const checkout = async (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (!backend) {
      // En la demo el enlace abre WhatsApp solo; el pedido queda en el panel de este navegador.
      placeOrder(cart, applied).catch(() => {});
      return;
    }
    e.preventDefault();
    if (sending) return;
    setSending(true);
    const tab = window.open('', '_blank');
    let url = `${WHATSAPP_URL}?text=${message(null, total, source)}`;
    try {
      const r = await placeOrder(cart, applied);
      url = `${WHATSAPP_URL}?text=${message(r.orderId, r.total, r.source)}`;
      clearCart();
      setApplied(null);
      setCode('');
      notify(`Pedido #${r.orderId} registrado`);
    } catch {
      notify('No pudimos registrar el pedido, pero igual te pasamos a WhatsApp.');
    }
    if (tab) tab.location.href = url;
    else window.location.href = url;
    setSending(false);
  };

  return (
    <AnimatePresence>
      {cartOpen && (
        <>
          <m.div className="haze fixed inset-0 z-50" exit={{ opacity: 0 }} transition={{ duration: 0.15 }} />
          <m.div
            className="veil fixed inset-0 z-50"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setCartOpen(false)}
          />
          <m.aside
            role="dialog"
            aria-modal="true"
            aria-label="Carrito"
            className="glass glass-panel fixed inset-y-2 right-2 z-50 flex w-[min(420px,calc(100%-1rem))] flex-col rounded-3xl p-5"
            initial={{ x: '110%' }}
            animate={{ x: 0 }}
            exit={{ x: '110%' }}
            transition={{ type: 'spring', stiffness: 320, damping: 34 }}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl">Tu carrito</h2>
              <button data-first onClick={() => setCartOpen(false)} aria-label="Cerrar" className="rounded-full p-2 hover:bg-white/10">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="-mx-1 mt-4 flex-1 space-y-2 overflow-y-auto overflow-x-hidden overscroll-contain px-1">
              <AnimatePresence initial={false}>
              {items.length === 0 && (
                <m.p
                  key="empty"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1, transition: { delay: 0.25 } }}
                  exit={{ opacity: 0 }}
                  className="py-12 text-center text-sm text-chrome-500"
                >
                  Todavía no agregaste nada.
                </m.p>
              )}
              {items.map(p => (
                <m.div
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
                </m.div>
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
                  href={`${WHATSAPP_URL}?text=${message(null, total, source)}`}
                  target="_blank"
                  rel="noreferrer"
                  onClick={checkout}
                  aria-busy={sending}
                  className="btn btn-lg btn-chrome w-full"
                >
                  {sending ? 'Registrando el pedido…' : 'Cerrar la compra por WhatsApp'}
                </a>
                <p className="text-center text-xs text-chrome-500">Te confirmamos stock y forma de pago en el momento.</p>
              </div>
            )}
          </m.aside>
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
