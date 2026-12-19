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

## Antes de publicar
- [ ] Fotos reales de cada modelo (hoy son ilustrativas y están marcadas como tal).
- [ ] Número de WhatsApp e Instagram reales (`catalog.ts`).
- [ ] Confirmar precios, garantía, medios de pago y envíos.
- [ ] Reemplazar el login de demo por un backend real (las cuentas de prueba están en el navegador).
- [ ] Sacar el bloque "Cuentas de prueba" del modal de cuenta.
