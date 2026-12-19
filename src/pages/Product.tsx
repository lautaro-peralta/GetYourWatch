import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Check, MessageCircle, Package, MapPin, ShieldCheck, Plus } from 'lucide-react';
import { useState, type MouseEvent } from 'react';
import GlareHover from '../components/reactbits/GlareHover';
import ShinyText from '../components/reactbits/ShinyText';
import ProductCard from '../components/ui/ProductCard';
import WatchImage from '../components/ui/WatchImage';
import { IN_THE_BOX, MOVEMENT_NOTES, TIERS, WHATSAPP_URL } from '../data/catalog';
import { usd, useStore } from '../store';

export default function Product() {
  const { id } = useParams();
  const { products, priceFor, addToCart, cart, setCartOpen, user } = useStore();
  const p = products.find(x => x.id === id);

  if (!p) {
    return (
      <section className="mx-auto max-w-md px-5 pt-40 text-center">
        <h1 className="font-display text-3xl">No encontramos ese reloj</h1>
        <p className="mt-2 text-chrome-400">Puede que ya no esté en vidriera. Escribinos y lo buscamos.</p>
        <Link to="/tienda" className="btn btn-chrome mt-6">Ver relojes</Link>
      </section>
    );
  }

  const { list, final, pct } = priceFor(p);
  const inCart = cart.includes(p.id);
  const note = MOVEMENT_NOTES[p.movement];
  const related = products
    .filter(x => x.id !== p.id)
    .sort((a, b) => score(b) - score(a))
    .slice(0, 3);
  function score(x: typeof p) {
    return (x!.brand === p!.brand ? 2 : 0) + (x!.movement === p!.movement ? 1 : 0);
  }
  const wa = `${WHATSAPP_URL}?text=${encodeURIComponent(`Hola! Quería consultar por el ${p.brand} ${p.line} ${p.ref}. ¿Lo tienen en stock?`)}`;
  const buy = () => (inCart ? setCartOpen(true) : addToCart(p.id));

  return (
    <article className="mx-auto max-w-6xl px-5 pb-28 pt-28 lg:pb-0">
      <nav aria-label="Ruta" className="mb-6 flex items-center gap-2 text-sm text-chrome-500">
        <Link to="/tienda" className="flex items-center gap-1 hover:text-chrome-100">
          <ArrowLeft className="h-4 w-4" /> Relojes
        </Link>
        <span>/</span>
        <span>{p.brand}</span>
      </nav>

      <div className="grid gap-10 lg:grid-cols-[1.05fr_0.95fr]">
        {/* Imagen con lupa: al pasar el mouse se amplía donde apuntás */}
        <div className="lg:sticky lg:top-28 lg:self-start">
          <GlareHover width="100%" borderRadius="28px" glareOpacity={0.3} glareSize={70} className="glass w-full p-2">
            <Zoom p={p} />
          </GlareHover>
          {p.photo === 'ilustrativa' && (
            <p className="mt-3 text-xs text-chrome-500">
              La foto es ilustrativa. Antes de comprar te mandamos fotos y video del reloj que te vas a llevar.
            </p>
          )}
        </div>

        <div>
          <p className="text-sm uppercase tracking-[0.2em] text-chrome-500">{p.brand} · {p.movement}</p>
          <h1 className="mt-2 font-display text-4xl leading-[1.05] sm:text-5xl">
            {p.line}
            {p.nickname && (
              <span className="block">
                <ShinyText text={p.nickname} color="#8a8a94" shineColor="#ffffff" speed={3.5} />
              </span>
            )}
          </h1>
          <p className="mt-2 font-mono text-sm text-chrome-400">Ref. {p.ref}</p>
          <p className="mt-6 max-w-lg text-lg leading-relaxed text-chrome-300">{p.blurb}</p>

          <div className="glass mt-8 rounded-3xl p-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                {pct > 0 && <p className="text-sm text-chrome-500 line-through">{usd(list)}</p>}
                <p className="font-display text-4xl tabular-nums">{usd(final)}</p>
                <p className="mt-1 text-sm text-chrome-400">
                  {pct > 0
                    ? `Con tu ${pct}% off de nivel ${TIERS.find(t => t.pct === pct)?.name}`
                    : user
                      ? 'En tu primera compra, WELCOME10 te da 10% off'
                      : 'Creá tu cuenta y en tu primera compra tenés 10% off'}
                </p>
              </div>
            </div>
            <div className="mt-6 flex flex-col gap-2">
              <button onClick={buy} className="btn btn-lg btn-chrome w-full">
                {inCart ? <Check className="h-5 w-5" /> : <Plus className="h-5 w-5" />}
                {inCart ? 'Ver carrito' : 'Lo quiero'}
              </button>
              <a href={wa} target="_blank" rel="noreferrer" className="btn btn-glass w-full">
                <MessageCircle className="h-4 w-4" /> Consultar por este
              </a>
            </div>
          </div>

          <ul className="mt-6 grid gap-3 text-sm sm:grid-cols-3">
            {[
              { icon: MapPin, t: 'Lo ves en Rosario antes de pagar' },
              { icon: Package, t: 'Envío con seguro a todo el país' },
              { icon: ShieldCheck, t: 'Garantía de la marca' },
            ].map(({ icon: Icon, t }) => (
              <li key={t} className="flex items-start gap-2 text-chrome-400">
                <Icon className="mt-0.5 h-4 w-4 shrink-0 text-chrome-300" strokeWidth={1.5} /> {t}
              </li>
            ))}
          </ul>

          <section className="mt-12">
            <h2 className="font-display text-2xl">Ficha técnica</h2>
            <dl className="mt-4 divide-y divide-white/10 rounded-3xl bg-white/[0.03] px-5 ring-1 ring-white/10">
              {p.details.map(([k, v]) => (
                <div key={k} className="grid grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] gap-4 py-3 text-sm">
                  <dt className="text-chrome-500">{k}</dt>
                  <dd className="text-chrome-100">{v}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-2 text-xs text-chrome-500">Datos según la ficha oficial de {p.brand}.</p>
          </section>

          <section className="mt-12">
            <h2 className="font-display text-2xl">Qué viene en la caja</h2>
            <ul className="mt-4 grid gap-2 sm:grid-cols-2">
              {IN_THE_BOX.map(i => (
                <li key={i} className="flex items-center gap-2 text-sm text-chrome-300">
                  <Check className="h-4 w-4 text-chrome-500" /> {i}
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>

      <section className="glass mt-20 rounded-[2rem] p-8 sm:p-12">
        <p className="text-sm text-chrome-500">Movimiento {p.movement.toLowerCase()}</p>
        <h2 className="mt-2 font-display text-3xl">{note.t}</h2>
        <p className="mt-4 max-w-2xl leading-relaxed text-chrome-300">{note.d}</p>
      </section>

      <section className="mt-20">
        <h2 className="font-display text-3xl">También te puede gustar</h2>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {related.map(r => (
            <ProductCard key={r.id} p={r} />
          ))}
        </div>
      </section>

      {/* Barra fija en mobile para no perder el botón de compra */}
      <div className="glass fixed inset-x-3 bottom-3 z-40 !bg-carbon-900/90 flex items-center justify-between gap-3 rounded-full py-2 pl-5 pr-2 lg:hidden">
        <div className="min-w-0">
          <p className="truncate text-xs text-chrome-400">{p.brand} {p.ref}</p>
          <p className="font-display tabular-nums">{usd(final)}</p>
        </div>
        <button onClick={buy} className="btn btn-chrome shrink-0">
          {inCart ? 'Ver carrito' : 'Lo quiero'}
        </button>
      </div>
    </article>
  );
}

function Zoom({ p }: { p: Parameters<typeof WatchImage>[0]['p'] }) {
  const [origin, setOrigin] = useState('50% 50%');
  const [on, setOn] = useState(false);
  const move = (e: MouseEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setOrigin(`${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`);
  };
  return (
    <div
      className="aspect-square w-full overflow-hidden rounded-[22px]"
      onMouseMove={move}
      onMouseEnter={() => setOn(true)}
      onMouseLeave={() => setOn(false)}
    >
      <div className="h-full w-full transition-transform duration-300 ease-out" style={{ transformOrigin: origin, transform: on && p.image ? 'scale(1.8)' : 'scale(1)' }}>
        <WatchImage p={p} className="h-full w-full" />
      </div>
    </div>
  );
}
