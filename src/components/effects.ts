import { lazy } from 'react';

// Efectos WebGL: decorativos y pesados, van en archivos aparte. Usarlos dentro de <Deferred>.
export const LightRays = lazy(() => import('./reactbits/LightRays'));
export const LiquidChrome = lazy(() => import('./reactbits/LiquidChrome'));
export const MetallicPaint = lazy(() => import('./reactbits/MetallicPaint'));
