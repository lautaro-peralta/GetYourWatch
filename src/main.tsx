import { startTransition, StrictMode, useEffect } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import './fonts.css';
import './index.css';
import App, { preloadRoute } from './App';
import { need } from './lib/need';

declare global {
  interface Window {
    /** Lo define el arranque de scripts/prerender.mjs: último botón tocado antes de hidratar. */
    __tap?: { (e: MouseEvent): void; on?: HTMLElement | null };
  }
}

const root = document.getElementById('root')!;
function Ready() {
  useEffect(() => {
    const button = window.__tap?.on;
    if (!button) return;
    window.__tap!.on = null;
    button.click();
  }, []);
  return null;
}

const app = (
  <StrictMode>
    <HashRouter>
      <App />
      <Ready />
    </HashRouter>
  </StrictMode>
);

/* El build deja el Inicio ya dibujado en index.html (scripts/prerender.mjs).
   En el Inicio React toma ese HTML; en otra ruta (#/...) se descarta. */
const start = () => {
  // Desde acá los toques los atiende React.
  if (window.__tap) document.removeEventListener('click', window.__tap, true);
  if (root.firstElementChild && /^#?\/?$/.test(location.hash)) {
    // Puede venir marcada como "otra ruta" si se entró con un link del mail (#access_token=…).
    document.documentElement.classList.remove('other-route');
    // Como transición, React hidrata por partes y no traba el scroll ni los toques.
    return startTransition(() => void hydrateRoot(root, app));
  }
  root.textContent = '';
  document.documentElement.classList.remove('other-route');
  createRoot(root).render(app);
};
// Si falta un archivo se recarga desde acá, con la portada todavía a la vista.
need(() => preloadRoute(location.hash.slice(1)))().then(start, start);
