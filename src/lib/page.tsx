import { lazy, Suspense, type ComponentType } from 'react';
import { need } from './need';

/* Página en su propio archivo JS. Si ya se precargó se dibuja en el acto, sin
   pasar por Suspense: hace falta para hidratar y evita parpadeos al navegar. */
export function page(load: () => Promise<{ default: ComponentType }>) {
  let Ready: ComponentType | undefined;
  const preload = () => load().then(mod => {
    Ready = mod.default;
    return mod;
  });
  const Lazy = lazy(need(preload));
  const Page = () => (Ready ? <Ready /> : <Suspense fallback={<div className="min-h-screen" />}><Lazy /></Suspense>);
  return Object.assign(Page, { preload });
}
