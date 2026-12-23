import { startTransition, StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import './fonts.css';
import './index.css';
import App, { preloadRoute } from './App';

const root = document.getElementById('root')!;
const app = (
  <StrictMode>
    <HashRouter>
      <App />
    </HashRouter>
  </StrictMode>
);

/* El build deja el Inicio ya dibujado en index.html (scripts/prerender.mjs).
   En el Inicio React toma ese HTML; en otra ruta (#/...) se descarta. */
const start = () => {
  if (root.firstElementChild && /^#?\/?$/.test(location.hash)) {
    // Como transición, React hidrata por partes y no traba el scroll ni los toques.
    return startTransition(() => void hydrateRoot(root, app));
  }
  root.textContent = '';
  document.documentElement.classList.remove('other-route');
  createRoot(root).render(app);
};
preloadRoute(location.hash.slice(1)).then(start, start);
