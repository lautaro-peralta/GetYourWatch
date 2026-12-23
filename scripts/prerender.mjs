// Último paso del build: dibuja el Inicio dentro de dist/index.html y mete el CSS en la página,
// así el primer pintado necesita una sola respuesta del servidor y no espera al JS.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';

const dist = new URL('../dist/', import.meta.url);
const read = f => readFileSync(new URL(f, dist), 'utf8');
const must = (ok, what) => {
  if (!ok) throw new Error(`prerender: ${what}`);
  return ok;
};
const swap = (s, from, to) => {
  must(s.includes(from), `no aparece ${from.slice(0, 60)}`);
  return s.replace(from, () => to);
};

const { render } = await import(new URL('../node_modules/.ssr/entry-server.js', import.meta.url));
const body = await render();
must(body.includes('Relojes'), 'el Inicio salió vacío');

let html = read('index.html');
const assets = readdirSync(new URL('assets/', dist));
const asset = re => `./assets/${must(assets.find(f => re.test(f)), `falta ${re}`)}`;

// CSS en línea. Sus url() son relativas a /assets y ahora se leen desde la raíz.
const [link, href] = must(html.match(/<link rel="stylesheet"[^>]*href="\.\/([^"]+)"[^>]*>/), 'falta el CSS');
const css = read(href).replace(/url\((["']?)\.\/(?!assets)/g, 'url($1./assets/').replace(/url\((['"]?)\.\.\//g, 'url($1./');
html = swap(html, link, `<style>${css}</style>`);
rmSync(new URL(href, dist));

// Arranque. En el Inicio el JS espera a que carguen la foto y las tipografías: no hace falta
// para ver la página y en una conexión lenta les quitaría ancho de banda. En otra ruta
// (#/tienda...) se oculta el Inicio y el JS baja ya mismo. Un toque en un botón antes de tiempo
// adelanta el JS y queda anotado en __tap; src/main.tsx lo repite cuando ya hay quien responda.
// Si justo se publicó otra versión y ese JS ya no está, recarga una vez (igual que src/lib/need.ts).
const [entry, main] = must(html.match(/<script type="module"[^>]*src="([^"]+)"[^>]*><\/script>/), 'falta el JS');
const preloads = [...html.matchAll(/\s*<link rel="modulepreload"[^>]*href="([^"]+)"[^>]*>/g)];
for (const [tag] of preloads) html = swap(html, tag, '');
html = swap(html, entry, '');
const urls = [main, ...preloads.map(m => m[1])];
const home = asset(/^Home-.*\.js$/);
const boot = `(function(d,h){var on;function go(){if(on)return;on=1;${JSON.stringify(urls)}.concat(h?${JSON.stringify(home)}:[]).forEach(function(u){var l=d.createElement('link');l.rel='modulepreload';l.crossOrigin='';l.href=u;d.head.append(l)});var s=d.createElement('script');s.type='module';s.crossOrigin='';s.src=${JSON.stringify(main)};s.onerror=miss;d.head.append(s)}function miss(){var k='gyw.reload',m=sessionStorage;if(Date.now()-m[k]<6e4)return;fetch('./',{method:'HEAD',cache:'no-store'}).then(function(){m[k]=Date.now();location.reload()})}if(h){addEventListener('load',go);window.__tap=function(e){__tap.on=e.target.closest('button');go()};d.addEventListener('click',__tap,true)}else{d.documentElement.classList.add('other-route');go()}})(document,/^#?\\/?$/.test(location.hash))`;
const head = [
  `<script>${boot}</script>`,
  '<style>.other-route #root{visibility:hidden}</style>',
].join('\n    ');
// La foto principal sale primero; las tipografías entran después sin mover nada (src/fonts.css).
const [, photo] = must(body.match(/srcSet="([^"]*-hero-[^"]*)"/i), 'falta la foto principal');
html = swap(html, '<meta charset="UTF-8" />', `<meta charset="UTF-8" />\n    <link rel="preload" as="image" type="image/avif" fetchpriority="high" imagesrcset="${photo}" imagesizes="256px">`);
html = swap(html, '<meta name="viewport"', `${head}\n    <meta name="viewport"`);
html = swap(html, '<!--app-->', body);
writeFileSync(new URL('index.html', dist), html);

// La CSP solo admite ese script en línea, por su hash.
const hash = createHash('sha256').update(boot).digest('base64');
const headers = swap(read('_headers'), "script-src 'self'", `script-src 'self' 'sha256-${hash}'`);

// Los archivos de /assets llevan un hash en el nombre, así que se guardan un año. Va uno por uno y
// no con /assets/*: esa regla también alcanzaría a un archivo inexistente, y como ahí se responde
// el Inicio, el navegador guardaría un año ese HTML en lugar del .js.
const files = readdirSync(new URL('assets/', dist));
must(files.length < 90, 'demasiados archivos en /assets (Cloudflare admite 100 reglas en _headers)');
const cache = files.map(f => `/assets/${f}\n  Cache-Control: public, max-age=31536000, immutable`).join('\n');
writeFileSync(new URL('_headers', dist), `${headers.trimEnd()}\n\n${cache}\n`);
console.log(`prerender: index.html ${(html.length / 1024).toFixed(1)} kB (CSS ${(css.length / 1024).toFixed(1)} kB, Inicio ${(body.length / 1024).toFixed(1)} kB)`);
