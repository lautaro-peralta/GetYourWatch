# Base de datos (Supabase)

## Puesta en marcha

1. En el proyecto de Supabase, abrí **SQL Editor** y corré, en orden, los dos archivos de `migrations/`:
   - `20261220000000_init.sql`: tablas, reglas de acceso (RLS) y funciones.
   - `20261220000100_seed.sql`: los 6 relojes y los cupones WELCOME10 (activo) y FIRST15 (pausado).
2. Cargá los mails de los administradores. Si ya tienen cuenta, el rol se les da en el momento:
   ```sql
   insert into public.admin_emails (email) values ('mail@ejemplo.com');
   ```
3. En **Authentication → URL Configuration**, poné como *Site URL* la dirección donde publiques el sitio.
4. Copiá `.env.example` como `.env.local` y completá `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY`
   (Project Settings → API). Después, `npm run build`.

Sin esas variables el sitio arranca en modo demo, con todo guardado en el navegador.

## Qué hay

- **profiles**: un perfil por cuenta, creado solo al registrarse. `extra_purchases` son las compras
  por fuera de la web que anota un admin.
- **products**: el catálogo. Lo ve cualquiera; solo el admin lo edita (por ejemplo, los destacados).
- **promos**: cupones. Solo los ve el admin; los clientes los validan con `quote_cart()`.
- **orders / order_items**: cada vez que alguien cierra la compra por WhatsApp se registra un pedido con
  `place_order()`. Los pedidos pagados o entregados cuentan como compra del cliente.

Los descuentos (nivel según las compras o cupón, el mejor de los dos, no se suman) y los totales se calculan en la
base: el navegador solo manda qué relojes y qué cupón. Los niveles están repetidos en `tier_pct()` y en `TIERS`
de `src/data/catalog.ts`: si cambian, hay que cambiar los dos.

## Publicación (Cloudflare Pages)

En Cloudflare: **Workers & Pages → Create → Pages → Connect to Git**, elegí el repo `GetYourWatch` y configurá:

- Framework preset: **None** (o Vite). Build command: `npm run build`. Build output directory: `dist`.
- Variables de entorno (Production y Preview): `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY`, con los mismos valores que `.env.local`.

Cada push a `main` publica una versión nueva. Para subir a mano: `npm run deploy` (pide iniciar sesión en Cloudflare).

Después, en Supabase → Authentication → URL Configuration, poné la dirección `*.pages.dev` (o tu dominio) como *Site URL*.
