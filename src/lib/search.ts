import type { Product } from '../data/catalog';

/* Buscador de relojes, el mismo para la barra y la tienda. No distingue tildes, mayúsculas ni guiones,
   entiende varias palabras en cualquier orden («casio solar», «esfera verde») y, si no hay nada exacto,
   ofrece lo más parecido («sieko», «sitizen»). */

const words = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().match(/[a-z0-9]+/g) ?? [];
const FILLER = new Set(words('reloj relojes de del el la los las un una con para en y'));
/** Sin género ni plural: «negro» encuentra «negra». */
const root = (t: string) => (t.length > 4 ? t.replace(/(es|os|as|o|a|s)$/, '') : t);

/** Letras de más, de menos, cambiadas o dadas vuelta entre dos palabras. */
function typos(a: string, b: string) {
  const d = [...Array(a.length + 1)].map((_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + Number(a[i - 1] !== b[j - 1]));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

export function search(products: Product[], q: string): { list: Product[]; near: boolean } {
  const terms = words(q).filter(t => !FILLER.has(t));
  if (!terms.length) return { list: products, near: false };

  const index = products.map(p => ({
    p,
    ref: words(p.ref).join(''),
    name: words(`${p.brand} ${p.line} ${p.nickname ?? ''} ${p.ref} ${p.style} ${p.movement}`),
    rest: words([p.blurb, ...[...p.specs, ...p.details].flat()].join(' ')),
  }));
  type Entry = (typeof index)[number];
  // Todas las palabras tienen que estar; pesa más el nombre que la ficha.
  const rank = (weigh: (e: Entry, t: string) => number) =>
    index
      .map(e => {
        const each = terms.map(t => weigh(e, t));
        return { p: e.p, n: each.includes(0) ? 0 : each.reduce((a, b) => a + b) };
      })
      .filter(r => r.n > 0)
      .sort((a, b) => b.n - a.n)
      .map(r => r.p);

  const exact = (e: Entry, t: string) => {
    if (e.name.some(w => w.startsWith(root(t)))) return 3;
    if (e.ref.includes(t)) return 2;
    return t.length > 2 && e.rest.some(w => w.startsWith(root(t))) ? 1 : 0;
  };
  const list = rank(exact);
  if (list.length) return { list, near: false };

  const alike = (e: Entry, t: string) => {
    const allowed = t.length > 6 ? 2 : t.length > 3 ? 1 : 0;
    return exact(e, t) || Number(allowed > 0 && e.name.some(w => Math.min(typos(t, w), typos(t, w.slice(0, t.length))) <= allowed));
  };
  return { list: rank(alike), near: true };
}
