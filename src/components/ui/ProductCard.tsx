import { Plus, RotateCcw } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import SpotlightCard from '../reactbits/SpotlightCard';
import GlareHover from '../reactbits/GlareHover';
import WatchImage from './WatchImage';
import CaseBack from './CaseBack';
import { usd, useStore } from '../../store';
import type { Product } from '../../data/catalog';

export default function ProductCard({ p }: { p: Product }) {
  const { priceFor, addToCart, cart } = useStore();
  const { list, final, pct } = priceFor(p);
  const inCart = cart.includes(p.id);
  const [back, setBack] = useState(false);

  return (
    <SpotlightCard
      className="group glass flex h-full flex-col overflow-hidden rounded-3xl p-2.5"
      spotlightColor="rgba(235, 238, 245, 0.22)"
      intensity={0.12}
      borderGlow={0.5}
    >
      <div className="relative">
        <GlareHover
          width="100%"
          borderRadius="18px"
          glareColor="#ffffff"
          glareOpacity={0.35}
          glareSize={60}
          className="aspect-square w-full"
        >
          {/* Frente: la foto. Dorso: el fondo de caja con las especificaciones. */}
          <div className="h-full w-full [perspective:1200px]">
            <div
              className="relative aspect-square w-full transition-transform duration-700 ease-[cubic-bezier(.2,.7,.2,1)] [transform-style:preserve-3d]"
              style={{ transform: back ? 'rotateY(180deg)' : 'none' }}
            >
              <Link
                to={`/reloj/${p.id}`}
                className="absolute inset-0 block [backface-visibility:hidden]"
                aria-label={`Ver ficha de ${p.brand} ${p.ref}`}
                tabIndex={back ? -1 : 0}
              >
                <WatchImage p={p} className="aspect-square w-full rounded-[18px]" />
              </Link>
              <div
                className="absolute inset-0 overflow-hidden rounded-[18px] [backface-visibility:hidden] [transform:rotateY(180deg)]"
                aria-hidden={!back}
              >
                <CaseBack p={p} />
              </div>
            </div>
          </div>
        </GlareHover>
      </div>

      <div className="flex flex-1 flex-col gap-3 px-2 pb-2 pt-4">
        <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.18em] text-chrome-500">
          <span>{p.brand}</span>
          <span>{p.movement}</span>
        </div>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
          <h3 className="font-display text-lg leading-tight text-chrome-100">
            <Link to={`/reloj/${p.id}`} className="hover:underline hover:decoration-white/30 hover:underline-offset-4">
              {p.line}
              {p.nickname && <span className="text-chrome-400"> · {p.nickname}</span>}
            </Link>
          </h3>
          <p className="mt-0.5 font-mono text-xs text-chrome-500">{p.ref}</p>
          </div>
          {/* Da vuelta la tarjeta: el fondo de caja muestra las especificaciones */}
          <button onClick={() => setBack(b => !b)} aria-pressed={back} className="btn btn-sm btn-glass shrink-0">
            <RotateCcw
              className="h-3.5 w-3.5 transition-transform duration-700 ease-[cubic-bezier(.2,.7,.2,1)]"
              style={{ transform: back ? 'rotate(-180deg)' : 'none' }}
            />
            <span className="grid">
              {(['Ver detalle', 'Ver foto'] as const).map((label, i) => (
                <span
                  key={label}
                  className="col-start-1 row-start-1 transition-all duration-500"
                  style={{ opacity: back === (i === 1) ? 1 : 0, transform: back === (i === 1) ? 'none' : `translateY(${i === 1 ? 6 : -6}px)` }}
                  aria-hidden={back !== (i === 1)}
                >
                  {label}
                </span>
              ))}
            </span>
          </button>
        </div>
        <div className="mt-auto flex items-end justify-between gap-2 pt-2">
          <div>
            {pct > 0 && <p className="text-xs text-chrome-500 line-through">{usd(list)}</p>}
            <p className="whitespace-nowrap font-display text-xl text-chrome-100 tabular-nums">{usd(final)}</p>
          </div>
          <button
            onClick={() => addToCart(p.id)}
            disabled={inCart}
            className={`btn btn-chrome shrink-0 ${inCart ? 'is-added' : ''}`}
            aria-label={inCart ? `${p.ref} ya está en el carrito` : `Agregar ${p.ref} al carrito`}
          >
            {/* El + gira y se desvanece; el tic se dibuja trazo a trazo */}
            <span className="relative grid h-4 w-4 place-items-center" aria-hidden="true">
              <AnimatePresence initial={false}>
                {inCart ? (
                  <motion.svg
                    key="check"
                    viewBox="0 0 24 24"
                    className="absolute h-4 w-4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2.4}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    exit={{ opacity: 0 }}
                  >
                    <motion.path
                      d="M5 12.5l4.5 4.5L19 7.5"
                      initial={{ pathLength: 0 }}
                      animate={{ pathLength: 1 }}
                      transition={{ duration: 0.45, delay: 0.18, ease: [0.22, 0.8, 0.24, 1] }}
                    />
                  </motion.svg>
                ) : (
                  <motion.span
                    key="plus"
                    className="absolute"
                    initial={{ rotate: -90, scale: 0.4, opacity: 0 }}
                    animate={{ rotate: 0, scale: 1, opacity: 1 }}
                    exit={{ rotate: 135, scale: 0.3, opacity: 0 }}
                    transition={{ duration: 0.3, ease: [0.22, 0.8, 0.24, 1] }}
                  >
                    <Plus className="h-4 w-4" />
                  </motion.span>
                )}
              </AnimatePresence>
            </span>
            {/* Los dos textos apilados: el botón no cambia de ancho al alternar */}
            <span className="grid">
              {(['Lo quiero', 'En el carrito'] as const).map((label, i) => (
                <span
                  key={label}
                  className="col-start-1 row-start-1 text-center transition-all duration-500"
                  style={{
                    opacity: inCart === (i === 1) ? 1 : 0,
                    transform: inCart === (i === 1) ? 'none' : `translateY(${i === 1 ? 6 : -6}px)`,
                  }}
                >
                  {label}
                </span>
              ))}
            </span>
          </button>
        </div>
      </div>
    </SpotlightCard>
  );
}
