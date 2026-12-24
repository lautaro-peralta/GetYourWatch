import { LazyMotion } from 'motion/react';
import { useEffect } from 'react';
import { Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import { onIdle } from './lib/idle';
import { need } from './lib/need';
import { page } from './lib/page';
import { StoreProvider } from './store';

const Home = page(() => import('./pages/Home'));
const Shop = page(() => import('./pages/Shop'));
const Product = page(() => import('./pages/Product'));
const Faq = page(() => import('./pages/Faq'));
const Admin = page(() => import('./pages/Admin'));

// Sin las animaciones, lo que aparece con un fundido (el carrito, la cuenta) quedaría invisible.
const motionFeatures = need(() => import('./lib/motion-features').then(f => f.default));

export function preloadRoute(path: string) {
  const p = path.startsWith('/tienda') ? Shop
    : path.startsWith('/reloj/') ? Product
    : path.startsWith('/preguntas') ? Faq
    : path.startsWith('/panel') ? Admin
    : Home;
  return p.preload();
}

export default function App() {
  // Con la página ya usable se bajan las demás, así navegar es instantáneo.
  useEffect(() => onIdle(() => void Promise.all([Home, Shop, Product, Faq].map(p => p.preload())).catch(() => {})), []);
  return (
    <LazyMotion features={motionFeatures} strict>
      <StoreProvider>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Home />} />
            <Route path="tienda" element={<Shop />} />
            <Route path="reloj/:id" element={<Product />} />
            <Route path="preguntas" element={<Faq />} />
            <Route path="panel" element={<Admin />} />
            <Route path="*" element={<Home />} />
          </Route>
        </Routes>
      </StoreProvider>
    </LazyMotion>
  );
}
