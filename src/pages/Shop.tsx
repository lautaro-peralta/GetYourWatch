import { useId, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import ProductCard from '../components/ui/ProductCard';
import { useStore } from '../store';
import { tierFor, type Brand, type Movement } from '../data/catalog';

type Sort = 'destacados' | 'menor' | 'mayor';

export default function Shop() {
  const { products, featuredIds, user } = useStore();
  const [q, setQ] = useState('');
  const [brand, setBrand] = useState<Brand | 'Todas'>('Todas');
  const [movement, setMovement] = useState<Movement | 'Todos'>('Todos');
  const [sort, setSort] = useState<Sort>('destacados');

  const list = useMemo(() => {
    const term = q.trim().toLowerCase();
    const out = products.filter(
      p =>
        (brand === 'Todas' || p.brand === brand) &&
        (movement === 'Todos' || p.movement === movement) &&
        (!term || `${p.brand} ${p.line} ${p.ref} ${p.nickname ?? ''} ${p.style}`.toLowerCase().includes(term)),
    );
    if (sort === 'menor') out.sort((a, b) => a.price - b.price);
    if (sort === 'mayor') out.sort((a, b) => b.price - a.price);
    if (sort === 'destacados') out.sort((a, b) => Number(featuredIds.includes(b.id)) - Number(featuredIds.includes(a.id)));
    return out;
  }, [products, featuredIds, q, brand, movement, sort]);

  const tier = user ? tierFor(user.months) : null;

  return (
    <section className="mx-auto max-w-6xl px-5 pt-32">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="text-xs uppercase tracking-[0.25em] text-chrome-500">Originales, con garantía</p>
          <h1 className="mt-2 font-display text-4xl sm:text-5xl">Relojes</h1>
          <p className="mt-2 text-chrome-400">Precios en dólares. Consultá por pago en pesos.</p>
        </div>
        <p className="glass rounded-full px-4 py-2 text-sm text-chrome-300">
          {tier && tier.pct > 0
            ? `Estás viendo precios con tu ${tier.pct}% off (${tier.name})`
            : 'Primera compra: WELCOME10 te da 10% off'}
        </p>
      </div>

      <div className="glass mt-8 flex flex-col gap-3 rounded-3xl p-3 lg:flex-row lg:items-center">
        <label className="flex flex-1 items-center gap-2 rounded-full bg-white/5 px-4 ring-1 ring-white/10 focus-within:ring-white/30">
          <Search className="h-4 w-4 text-chrome-500" />
          <input
            value={q}
            onChange={e => setQ(e.target.value)}
            placeholder="Buscá por modelo o referencia (ej. Tsuyosa, SNE597)"
            aria-label="Buscar relojes"
            className="w-full bg-transparent py-2.5 text-sm outline-none placeholder:text-chrome-500"
          />
        </label>
        <Pills options={['Todas', ...Array.from(new Set(products.map(p => p.brand)))]} value={brand} onChange={setBrand} />
        <Pills options={['Todos', 'Automático', 'Solar'] as const} value={movement} onChange={setMovement} />
        <select
          value={sort}
          onChange={e => setSort(e.target.value as Sort)}
          aria-label="Ordenar"
          className="rounded-full bg-white/5 px-4 py-2.5 text-sm ring-1 ring-white/10 outline-none"
        >
          <option value="destacados">Destacados</option>
          <option value="menor">Precio: menor a mayor</option>
          <option value="mayor">Precio: mayor a menor</option>
        </select>
      </div>

      <p className="mt-6 text-sm text-chrome-500" aria-live="polite">
        {list.length === 1 ? '1 reloj' : `${list.length} relojes`}
      </p>

      <motion.div layout className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <AnimatePresence mode="popLayout">
          {list.map(p => (
            <motion.div
              key={p.id}
              layout
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.25 }}
            >
              <ProductCard p={p} />
            </motion.div>
          ))}
        </AnimatePresence>
      </motion.div>

      <AnimatePresence>
        {list.length === 0 && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0, transition: { delay: 0.2 } }}
            exit={{ opacity: 0 }}
            className="glass mt-4 rounded-3xl p-10 text-center text-chrome-400"
          >
            No encontramos nada con esos filtros. Probá con otra marca o escribinos: muchas veces lo conseguimos por encargo.
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

function Pills<T extends string>({ options, value, onChange }: { options: readonly T[]; value: T; onChange: (v: T) => void }) {
  const id = useId();
  return (
    <div className="flex rounded-full bg-white/5 p-1 ring-1 ring-white/10">
      {options.map(o => (
        <button
          key={o}
          onClick={() => onChange(o)}
          aria-pressed={value === o}
          className={`relative rounded-full px-3.5 py-1.5 text-sm transition-colors duration-300 ${value === o ? 'text-carbon-950' : 'text-chrome-400 hover:text-chrome-100'}`}
        >
          {value === o && (
            <motion.span
              layoutId={`pill-${id}`}
              className="absolute inset-0 rounded-full bg-chrome-100"
              transition={{ type: 'spring', stiffness: 380, damping: 34 }}
            />
          )}
          <span className="relative">{o}</span>
        </button>
      ))}
    </div>
  );
}
