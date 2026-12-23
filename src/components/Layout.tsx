import { Outlet, useLocation } from 'react-router-dom';
import * as m from 'motion/react-m';
import { AnimatePresence } from 'motion/react';
import { lazy, Suspense, useEffect, useState } from 'react';
import GradualBlur from './reactbits/GradualBlur';
import { LightRays } from './effects';
import Deferred from './ui/Deferred';
import { onIdle } from '../lib/idle';
import Navbar from './Navbar';
import Footer from './Footer';
import WhatsAppButton from './ui/WhatsAppButton';
import { useStore } from '../store';

const loadCart = () => import('./CartDrawer');
const loadAccount = () => import('./AccountModal');
const CartDrawer = lazy(loadCart);
const AccountModal = lazy(loadAccount);
const HoverChrome = lazy(() => import('./ui/HoverChrome'));

export default function Layout() {
  const { pathname } = useLocation();
  const { toast, cartOpen, accountOpen, recovering, linkError } = useStore();
  const calm = cartOpen || accountOpen; // con un cartel abierto, el fondo se queda quieto
  // La primera página ya viene pintada: ni fundido ni salto de scroll.
  const [seen, setSeen] = useState(pathname);
  const [moved, setMoved] = useState(false);
  if (seen !== pathname) {
    setSeen(pathname);
    setMoved(true);
  }
  useEffect(() => {
    if (moved) window.scrollTo({ top: 0 });
  }, [pathname, moved]);

  // Carrito y cuenta se montan la primera vez que se abren; el código se baja antes, en reposo.
  const [used, setUsed] = useState({ cart: false, account: false });
  if (cartOpen && !used.cart) setUsed({ ...used, cart: true });
  // Al volver del mail de recuperación también se monta: el modal se abre solo.
  if ((accountOpen || recovering || linkError) && !used.account) setUsed({ ...used, account: true });
  useEffect(() => onIdle(() => void Promise.all([loadCart(), loadAccount()]).catch(() => {})), []);

  return (
    <>
      <div className="fixed inset-0 -z-10 bg-[radial-gradient(60%_45%_at_70%_10%,rgba(220,224,232,0.07),transparent_70%),#050507]" />
      <div className="pointer-events-none fixed inset-0 -z-10">
        <Deferred><LightRays
          raysOrigin="top-center"
          raysColor="#e6e9f0"
          raysSpeed={calm ? 0 : 0.6}
          lightSpread={0.7}
          rayLength={1.6}
          intensity={0.55}
          followMouse={!calm}
          mouseInfluence={0.06}
          cursorShadow={false}
          clickPulse={false}
          noiseAmount={0}
          maxDevicePixelRatio={0.4}
        /></Deferred>
      </div>
      <div className="grain" aria-hidden="true" />

      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-white focus:px-4 focus:py-2 focus:text-black">
        Ir al contenido
      </a>
      <Navbar />
      <main id="main" className="relative z-10">
        <m.div
          key={pathname}
          initial={moved ? { opacity: 0, y: 12 } : false}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.2, 0.7, 0.2, 1] }}
        >
          <Outlet />
        </m.div>
      </main>
      <Footer />
      <div className="hidden lg:block">
        <GradualBlur target="page" position="bottom" height="5rem" strength={1.5} layers={3} curve="bezier" zIndex={30} />
      </div>
      <Deferred><HoverChrome /></Deferred>
      <WhatsAppButton />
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
