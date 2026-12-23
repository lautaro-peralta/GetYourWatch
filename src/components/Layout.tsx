import { Outlet, useLocation } from 'react-router-dom';
import * as m from 'motion/react-m';
import { AnimatePresence } from 'motion/react';
import { lazy, Suspense, useEffect, useState } from 'react';
import { onIdle } from '../lib/idle';
import { RAYS } from '../fx/specs';
import { useInert } from '../lib/overlay';
import Navbar from './Navbar';
import Footer from './Footer';
import Fx from './ui/Fx';
import HoverChrome from './ui/HoverChrome';
import WhatsAppButton from './ui/WhatsAppButton';
import { useStore } from '../store';

const loadCart = () => import('./CartDrawer');
const loadAccount = () => import('./AccountModal');
const CartDrawer = lazy(loadCart);
const AccountModal = lazy(loadAccount);

export default function Layout() {
  const { pathname } = useLocation();
  const { toast, cartOpen, accountOpen, recovering, linkError } = useStore();
  // La primera página ya viene pintada: ni fundido ni salto de scroll.
  const [seen, setSeen] = useState(pathname);
  const [moved, setMoved] = useState(false);
  if (seen !== pathname) {
    setSeen(pathname);
    setMoved(true);
  }
  useEffect(() => {
    if (moved) window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname, moved]);

  // Carrito y cuenta se montan la primera vez que se abren; el código se baja antes, en reposo.
  const [used, setUsed] = useState({ cart: false, account: false });
  if (cartOpen && !used.cart) setUsed({ ...used, cart: true });
  // Al volver del mail de recuperación también se monta: el modal se abre solo.
  if ((accountOpen || recovering || linkError) && !used.account) setUsed({ ...used, account: true });
  useEffect(() => onIdle(() => void Promise.all([loadCart(), loadAccount()]).catch(() => {})), []);

  // Con algo abierto por delante, lo de atrás no recibe toques, foco ni teclado (src/lib/overlay.ts).
  const inert = useInert();

  return (
    <>
      <Fx spec={RAYS} now className="fx-bg" />
      <HoverChrome />

      <div inert={inert.bar}>
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-white focus:px-4 focus:py-2 focus:text-black">
          Ir al contenido
        </a>
        <Navbar />
      </div>
      <div inert={inert.page}>
        <main id="main" className="relative z-10">
          <m.div
            key={pathname}
            initial={moved ? { opacity: 0, y: 12 } : false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, ease: [0.2, 0.7, 0.2, 1] }}
          >
            <Outlet />
          </m.div>
        </main>
        <Footer />
        <div className="edge-blur max-lg:hidden" aria-hidden="true">
          <i />
          <i />
        </div>
        {!pathname.startsWith('/panel') && <WhatsAppButton />}
      </div>
      <Suspense fallback={null}>{used.cart && <CartDrawer />}</Suspense>
      <Suspense fallback={null}>{used.account && <AccountModal />}</Suspense>

      <AnimatePresence>
        {toast && (
          <m.div
            role="status"
            className="glass glass-blur fixed bottom-6 left-1/2 z-[60] -translate-x-1/2 rounded-full px-5 py-2.5 text-sm"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
          >
            {toast}
          </m.div>
        )}
      </AnimatePresence>
    </>
  );
}
