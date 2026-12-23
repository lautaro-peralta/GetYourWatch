import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import * as m from 'motion/react-m';
import { AnimatePresence } from 'motion/react';
import { ShoppingBag, User, Menu, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useOverlay } from '../lib/overlay';
import { useStore } from '../store';
import SlideList from './ui/SlideList';

const LINKS = [
  { to: '/', label: 'Inicio' },
  { to: '/tienda', label: 'Tienda' },
  { to: '/preguntas', label: 'Preguntas' },
];

export default function Navbar() {
  const { cart, setCartOpen, setAccountOpen, user } = useStore();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  useOverlay(open, 'menu', () => setOpen(false));
  // Al ensanchar la ventana el menú deja de verse: que no quede el fondo trabado.
  useEffect(() => {
    const wide = matchMedia('(min-width: 768px)');
    const shut = () => setOpen(false);
    wide.addEventListener('change', shut);
    return () => wide.removeEventListener('change', shut);
  }, []);
  const links = user?.admin ? [...LINKS, { to: '/panel', label: 'Panel' }] : LINKS;

  return (
    <header className="fixed inset-x-0 top-0 z-[45] px-3 pt-3 sm:px-6">
      <AnimatePresence>
        {open && (
          <m.div
            className="veil fixed inset-0 md:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setOpen(false)}
          />
        )}
      </AnimatePresence>
      <nav className="glass glass-blur mx-auto flex max-w-6xl items-center justify-between rounded-full py-2 pl-2 pr-2 sm:pl-3">
        <NavLink to="/" className="flex items-center gap-2.5" aria-label="GetYourWatch, inicio">
          <img src="./img/r/logo-108.webp" alt="" width={36} height={36} className="h-9 w-9 rounded-full ring-1 ring-white/25" />
          <span className="hidden font-display text-lg font-medium tracking-tight text-chrome-100 sm:block">
            GetYourWatch
          </span>
        </NavLink>

        <ul className="hidden items-center gap-1 md:flex">
          {links.map(l => {
            const active =
              l.to === '/' ? pathname === '/' : pathname.startsWith(l.to) || (l.to === '/tienda' && pathname.startsWith('/reloj'));
            return (
              <li key={l.to} className="relative">
                <NavLink
                  to={l.to}
                  className={`relative z-10 block rounded-full px-4 py-2 text-sm transition-colors ${
                    active ? 'text-carbon-950' : 'text-chrome-400 hover:text-chrome-100'
                  }`}
                >
                  {l.label}
                </NavLink>
                {active && (
                  <m.span
                    layoutId="nav-pill"
                    className="absolute inset-0 rounded-full bg-chrome-100"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                  />
                )}
              </li>
            );
          })}
        </ul>

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => {
              setOpen(false);
              setAccountOpen(true);
            }}
            className="flex items-center gap-2 rounded-full px-3 py-2 text-sm text-chrome-300 transition hover:bg-white/5 hover:text-chrome-100"
          >
            <User className="h-4 w-4" />
            <span className="hidden sm:inline">{user ? user.name.split(' ')[0] : 'Entrar'}</span>
          </button>
          <button
            onClick={() => {
              setOpen(false);
              setCartOpen(true);
            }}
            className="relative grid h-10 w-10 place-items-center rounded-full bg-white/5 text-chrome-100 ring-1 ring-white/10 transition hover:bg-white/10"
            aria-label={`Carrito, ${cart.length} productos`}
          >
            <ShoppingBag className="h-4 w-4" />
            <AnimatePresence>
              {cart.length > 0 && (
                <m.span
                  key={cart.length}
                  initial={{ scale: 0.4, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.4, opacity: 0 }}
                  transition={{ type: 'spring', stiffness: 500, damping: 26 }}
                  className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-chrome-100 px-1 text-[10px] font-bold text-carbon-950"
                >
                  {cart.length}
                </m.span>
              )}
            </AnimatePresence>
          </button>
          <button
            className="grid h-10 w-10 place-items-center rounded-full text-chrome-200 md:hidden"
            onClick={() => {
              setActive(-1);
              setOpen(o => !o);
            }}
            aria-expanded={open}
            aria-label="Menú"
          >
            <AnimatePresence mode="wait" initial={false}>
              <m.span
                key={open ? 'x' : 'menu'}
                initial={{ rotate: -90, opacity: 0 }}
                animate={{ rotate: 0, opacity: 1 }}
                exit={{ rotate: 90, opacity: 0 }}
                transition={{ duration: 0.2 }}
              >
                {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </m.span>
            </AnimatePresence>
          </button>
        </div>
      </nav>

      <AnimatePresence>
      {open && (
        <m.div
          initial={{ opacity: 0, y: -8, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -8, scale: 0.98 }}
          transition={{ duration: 0.25, ease: [0.22, 0.8, 0.24, 1] }}
          className="glass glass-blur mx-auto mt-2 max-w-6xl origin-top rounded-3xl p-2 md:hidden"
        >
          <SlideList
            active={active}
            setActive={setActive}
            onPick={i => {
              setActive(i);
              setOpen(false);
              navigate(links[i].to);
            }}
          >
            {links.map((l, i) => (
              <NavLink
                key={l.to}
                to={l.to}
                data-i={i}
                data-on={i === active || undefined}
                draggable={false}
                className={({ isActive }) => `slide-item block px-4 py-3 text-sm ${isActive && i !== active ? 'bg-white/10 text-chrome-100' : ''}`}
              >
                <span className="block">{l.label}</span>
              </NavLink>
            ))}
          </SlideList>
        </m.div>
      )}
      </AnimatePresence>
    </header>
  );
}
