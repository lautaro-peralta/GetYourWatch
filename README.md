# GetYourWatch · Rosario

Prototipo de la tienda (React 19 + Vite + Tailwind v4 + Motion). Negro y cromado, glassmorphism.

```bash
npm install
npm run dev
```

## Estructura
- `src/data/catalog.ts` — productos (fichas verificadas con las webs oficiales), niveles, FAQ, links de WhatsApp/Instagram.
- `src/store.tsx` — carrito, sesión, catálogo, cupones y pedidos. Con Supabase configurado viven en la base; sin Supabase queda un modo demo en el navegador.
- `src/admin/` — el panel de gestión (`#/panel`, solo cuentas administradoras).
- `supabase/migrations/` — la base: tablas, reglas de acceso y cálculos.
- `src/components/reactbits/` — componentes de React Bits (licencia MIT + Commons Clause, ver `LICENSE-reactbits.md`).
- `src/fx/` — los efectos en vivo: rayos, metal y cromo. Los shaders son de React Bits, con la misma licencia.
- `src/pages/` — Inicio, Relojes, Preguntas, Panel.

## Panel
- Secciones: Resumen, Relojes (un renglón por reloj físico), Ventas, Caja, Pedidos, Catálogo, Clientes y Ajustes.
- Los datos de gestión están en `stock`, `sales`, `cash_moves`, `cash_counts` y `settings` (migración `20261223000000_gestion.sql`). Solo los lee un administrador (RLS con `is_admin()`).
- Los costos van en `stock` y nunca en `products`: esa tabla es pública, con todas sus columnas.
- Los montos se guardan en la moneda en que se pagó, con el dólar de ese día. Los dólares, la ganancia, los estados y los totales los calcula la base (`stock_view`, `sales_view`, `admin_summary()`), así otro sistema puede leer lo mismo sin repetir cuentas.
- Si falta esa migración, el panel lo avisa y siguen andando Pedidos, Catálogo (solo destacados), Cupones y Clientes.

## Velocidad
- `npm run build` termina en `scripts/prerender.mjs`: deja el Inicio dibujado en `index.html`, con el CSS en línea. Lo que se renderiza en el Inicio tiene que dar lo mismo en Node y en el navegador (nada de `window` o `localStorage` durante el render).
- Foto o tipografía nueva: correr `python3 scripts/optimize-assets.py`, commitear el resultado y sumar la foto a `src/lib/images.ts`. Sin eso se sirve la original.
- Los efectos los dibuja un Worker (`src/fx/worker.ts`), fuera del hilo de la página: solo los que se ven, a 20 o 30 cuadros por segundo, y con menos resolución si el equipo no llega. Las imágenes de `public/img/fx` son su primer cuadro: se ven al instante y quedan fijas si no hay WebGL, si el equipo no puede o si la persona pidió menos movimiento. Si cambia un shader o un valor de `src/fx/specs.ts`, hay que volver a capturarlas.
- Los desenfoques grandes van solo con placa de video (`fx-gpu` en `<html>`, lo pone `src/fx/stage.ts`). Todo lo demás se anima con `transform` u `opacity`.
- `supabase-js` se baja solo si hay sesión o se abre la cuenta o el carrito.

## Antes de publicar
- [ ] Fotos reales de cada modelo (hoy son ilustrativas y están marcadas como tal).
- [ ] Número de WhatsApp e Instagram reales (`catalog.ts`).
- [ ] Confirmar precios, garantía, medios de pago y envíos.
- [ ] Reemplazar el login de demo por un backend real (las cuentas de prueba están en el navegador).
- [ ] Sacar el bloque "Cuentas de prueba" del modal de cuenta.
