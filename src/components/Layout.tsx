import { Outlet, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect } from 'react';
import LightRays from './reactbits/LightRays';
import GradualBlur from './reactbits/GradualBlur';
import Navbar from './Navbar';
import Footer from './Footer';
import CartDrawer from './CartDrawer';
import AccountModal from './AccountModal';
import HoverChrome from './ui/HoverChrome';
import WhatsAppButton from './ui/WhatsAppButton';
import { useStore } from '../store';

export default function Layout() {
  const { pathname } = useLocation();
  const { toast, cartOpen, accountOpen } = useStore();
  const calm = cartOpen || accountOpen; // con un cartel abierto, el fondo se queda quieto
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [pathname]);

  return (
    <>
      <div className="fixed inset-0 -z-10 bg-[radial-gradient(60%_45%_at_70%_10%,rgba(220,224,232,0.07),transparent_70%),#050507]" />
      <div className="pointer-events-none fixed inset-0 -z-10">
        <LightRays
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
          noiseAmount={0.04}
        />
      </div>
      <div className="grain" aria-hidden="true" />

      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-white focus:px-4 focus:py-2 focus:text-black">
        Ir al contenido
      </a>
      <Navbar />
      <main id="main" className="relative z-10">
        <motion.div
          key={pathname}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.2, 0.7, 0.2, 1] }}
        >
          <Outlet />
        </motion.div>
      </main>
      <Footer />
      <div className="hidden lg:block">
        <GradualBlur target="page" position="bottom" height="5rem" strength={1.5} layers={5} curve="bezier" zIndex={30} />
      </div>
      <HoverChrome />
      <WhatsAppButton />
      <CartDrawer />
      <AccountModal />

      <AnimatePresence>
        {toast && (
          <motion.div
            role="status"
            className="glass fixed bottom-6 left-1/2 z-[60] -translate-x-1/2 rounded-full px-5 py-2.5 text-sm"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
