import * as m from 'motion/react-m';
import { AnimatePresence } from 'motion/react';
import { ArrowRight, Search, X } from 'lucide-react';
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { WHATSAPP_URL } from '../data/catalog';
import { useOverlay } from '../lib/overlay';
import { search } from '../lib/search';
import { usd, useStore } from '../store';
import SlideList from './ui/SlideList';
import WatchImage from './ui/WatchImage';

const SHOWN = 4; // los que entran en un celular con el teclado abierto

/* Buscador de la barra. En el celular, al tocarlo ocupa toda la barra (lo demás lo esconde Navbar) y los
   resultados salen debajo. */
export default function SearchBox({ open, setOpen }: { open: boolean; setOpen: (open: boolean) => void }) {
  const { products, featuredIds, priceFor } = useStore();
  const navigate = useNavigate();
  const id = useId();
  const [q, setQ] = useState('');
  const [active, setActive] = useState(-1);
  const input = useRef<HTMLInputElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  const close = () => {
    setOpen(false);
    setQ('');
    setActive(-1);
  };
  useOverlay(open, 'menu', close);

  // Si lo tocaron antes de que llegara el JS, sigue desde ahí.
  useEffect(() => {
    if (document.activeElement !== input.current) return;
    setQ(input.current!.value);
    setOpen(true);
  }, [setOpen]);

  // Los resultados entran en lo que deja libre el teclado del celular.
  useEffect(() => {
    if (!open) return;
    const view = window.visualViewport;
    const fit = () => panel.current?.style.setProperty('--free', `${(view?.height ?? innerHeight) - input.current!.getBoundingClientRect().bottom}px`);
    fit();
    view?.addEventListener('resize', fit);
    return () => view?.removeEventListener('resize', fit);
  }, [open]);

  const term = q.trim();
  const { list, near } = search(products, term);
  const found = term ? list : [...list].sort((a, b) => Number(featuredIds.includes(b.id)) - Number(featuredIds.includes(a.id)));
  const shown = found.slice(0, SHOWN);
  const more = found.length > shown.length;
  const last = shown.length - (more ? 0 : 1);

  const go = (to: string) => {
    input.current?.blur(); // guarda el teclado del celular
    close();
    navigate(to);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };
  const all = () => go(term ? `/tienda?q=${encodeURIComponent(term)}` : '/tienda');
  const pick = (i: number) => (shown[i] ? go(`/reloj/${shown[i].id}`) : all());

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    if (!open) return setOpen(true);
    const i = e.key === 'ArrowDown' ? Math.min(last, active + 1) : Math.max(-1, active - 1);
    setActive(i);
    document.getElementById(`${id}-${i}`)?.scrollIntoView({ block: 'nearest' });
  };

  return (
    <form
      role="search"
      onSubmit={e => {
        e.preventDefault();
        if (active >= 0) pick(active);
        else all();
      }}
      className={`flex h-10 min-w-0 flex-1 items-center gap-2 rounded-full bg-white/5 pl-3 ring-1 transition-shadow duration-200 md:relative md:max-w-56 ${open ? 'ring-white/30' : 'ring-white/10'}`}
    >
      <Search className="h-4 w-4 shrink-0 text-chrome-400" aria-hidden="true" />
      {/* 16 px en el celular: con menos, el iPhone agranda la página al tocarlo. */}
      <input
        ref={input}
        type="search"
        value={q}
        onChange={e => {
          setQ(e.target.value);
          setActive(-1);
          setOpen(true);
        }}
        onClick={() => setOpen(true)}
        onKeyDown={onKeyDown}
        placeholder={open ? 'Marca o modelo' : 'Buscar'}
        aria-label="Buscar un reloj"
        role="combobox"
        aria-expanded={open && shown.length > 0}
        aria-controls={`${id}-list`}
        aria-autocomplete="list"
        aria-activedescendant={active >= 0 ? `${id}-${active}` : undefined}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
        enterKeyHint="search"
        className="h-full w-full min-w-0 bg-transparent text-base outline-none placeholder:text-chrome-400 md:text-sm [&::-webkit-search-cancel-button]:hidden"
      />
      {open && (
        <button
          type="button"
          onClick={() => {
            input.current?.blur();
            close();
          }}
          aria-label="Cerrar el buscador"
          className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-chrome-300 hover:text-chrome-100"
        >
          <X className="h-4 w-4" />
        </button>
      )}

      <AnimatePresence>
        {open && (
          <m.div
            ref={panel}
            initial={{ opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.2, ease: [0.22, 0.8, 0.24, 1] }}
            // Que tocar un resultado no le saque el foco al campo antes de tiempo.
            onMouseDown={e => e.preventDefault()}
            className="search-panel glass"
          >
            <p role="status" className="px-3 pb-1.5 pt-2 text-xs text-chrome-400">
              {!term ? 'Destacados'
                : !found.length ? `No encontramos «${term}»`
                : near ? 'Nada exacto. Lo más parecido:'
                : found.length === 1 ? '1 reloj' : `${found.length} relojes`}
            </p>
            {found.length > 0 ? (
              <SlideList
                id={`${id}-list`}
                role="listbox"
                aria-label="Relojes encontrados"
                active={active}
                setActive={setActive}
                onPick={pick}
                className="min-h-0 overflow-y-auto overscroll-contain"
              >
                {shown.map((p, i) => (
                  <div
                    key={p.id}
                    id={`${id}-${i}`}
                    data-i={i}
                    data-on={i === active || undefined}
                    role="option"
                    aria-selected={i === active}
                    className="slide-item flex items-center gap-3 p-1.5 pr-3"
                  >
                    <span className="flex min-w-0 flex-1 items-center gap-3">
                      <WatchImage p={p} sizes="44px" className="h-11 w-11 shrink-0 rounded-xl" />
                      <span className="min-w-0 leading-tight">
                        <span className="block truncate text-sm">{p.brand} {p.line}</span>
                        <span className="mt-0.5 block truncate font-mono text-[11px] opacity-60">{p.ref} · {p.movement}</span>
                      </span>
                    </span>
                    <span className="shrink-0 text-sm tabular-nums">{usd(priceFor(p).final)}</span>
                  </div>
                ))}
                {more && (
                  <div
                    id={`${id}-${shown.length}`}
                    data-i={shown.length}
                    data-on={active === shown.length || undefined}
                    role="option"
                    aria-selected={active === shown.length}
                    className="slide-item flex min-h-11 items-center justify-between px-3 text-sm"
                  >
                    <span>{term ? `Ver los ${found.length} en la tienda` : 'Ver toda la tienda'}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </div>
                )}
              </SlideList>
            ) : (
              <div className="px-3 pb-3 text-sm text-chrome-300">
                <p>Muchas veces lo conseguimos por encargo.</p>
                <a
                  href={`${WHATSAPP_URL}?text=${encodeURIComponent(`Hola! Estoy buscando este reloj: ${term}`)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-sm btn-chrome mt-3"
                >
                  Preguntar por WhatsApp
                </a>
              </div>
            )}
          </m.div>
        )}
      </AnimatePresence>
    </form>
  );
}
