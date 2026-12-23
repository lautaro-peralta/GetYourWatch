# GetYourWatch · Rosario

Prototipo de la tienda (React 19 + Vite + Tailwind v4 + Motion). Negro y cromado, glassmorphism.

```bash
npm install
npm run dev
```

## Estructura
- `src/data/catalog.ts` — productos (fichas verificadas con las webs oficiales), niveles, FAQ, links de WhatsApp/Instagram.
- `src/store.tsx` — carrito, sesión, cupones y destacados (localStorage, solo demo).
- `src/components/reactbits/` — componentes de React Bits (licencia MIT + Commons Clause, ver `LICENSE-reactbits.md`).
- `src/pages/` — Inicio, Relojes, Preguntas, Panel.

## Velocidad
- `npm run build` termina en `scripts/prerender.mjs`: deja el Inicio dibujado en `index.html`, con el CSS en línea. Lo que se renderiza en el Inicio tiene que dar lo mismo en Node y en el navegador (nada de `window` o `localStorage` durante el render).
- Foto o tipografía nueva: correr `python3 scripts/optimize-assets.py`, commitear el resultado y sumar la foto a `src/lib/images.ts`. Sin eso se sirve la original.
- Los efectos (rayos, íconos metálicos, cromo) son imágenes en `public/img/fx`, capturadas de los componentes WebGL de React Bits que había hasta el commit `9d5b47c`. Lo que se anima es solo `transform` u `opacity`.
- `supabase-js` se baja solo si hay sesión o se abre la cuenta o el carrito.

## Antes de publicar
- [ ] Fotos reales de cada modelo (hoy son ilustrativas y están marcadas como tal).
- [ ] Número de WhatsApp e Instagram reales (`catalog.ts`).
- [ ] Confirmar precios, garantía, medios de pago y envíos.
- [ ] Reemplazar el login de demo por un backend real (las cuentas de prueba están en el navegador).
- [ ] Sacar el bloque "Cuentas de prueba" del modal de cuenta.
