import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { PRODUCTS, tierFor, type Product } from './data/catalog';

// Estado de demo en localStorage. En producción esto va contra un backend real
// (las contraseñas en texto plano y los usuarios en el navegador son solo para el prototipo).

export interface User {
  email: string;
  password: string;
  name: string;
  admin: boolean;
  months: number;
  purchases: number;
}
export interface Promo {
  code: string;
  percent: number;
  firstPurchaseOnly: boolean;
  active: boolean;
}

const DEMO_USERS: User[] = [
  { email: 'nuevo@gyw.com', password: 'demo1234', name: 'Lucas Gómez', admin: false, months: 1, purchases: 0 },
  { email: 'oro@gyw.com', password: 'demo1234', name: 'Valentina Ríos', admin: false, months: 28, purchases: 3 },
  { email: 'admin@gyw.com', password: 'demo1234', name: 'Administración', admin: true, months: 40, purchases: 5 },
];
const DEMO_PROMOS: Promo[] = [
  { code: 'WELCOME10', percent: 10, firstPurchaseOnly: true, active: true },
  { code: 'FIRST15', percent: 15, firstPurchaseOnly: true, active: false },
];

function usePersisted<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : initial;
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* modo privado: seguimos sin persistir */
    }
  }, [key, value]);
  return [value, setValue] as const;
}

interface Store {
  products: Product[];
  featuredIds: string[];
  toggleFeatured: (id: string) => void;
  users: User[];
  setUserMonths: (email: string, months: number) => void;
  user: User | null;
  login: (email: string, password: string) => string | null;
  register: (name: string, email: string, password: string) => string | null;
  logout: () => void;
  promos: Promo[];
  addPromo: (p: Promo) => string | null;
  togglePromo: (code: string) => void;
  cart: string[];
  addToCart: (id: string) => void;
  removeFromCart: (id: string) => void;
  clearCart: () => void;
  cartOpen: boolean;
  setCartOpen: (v: boolean) => void;
  accountOpen: boolean;
  setAccountOpen: (v: boolean) => void;
  toast: string | null;
  notify: (msg: string) => void;
  priceFor: (p: Product) => { list: number; final: number; pct: number };
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [users, setUsers] = usePersisted('gyw.users.v2', DEMO_USERS);
  const [promos, setPromos] = usePersisted('gyw.promos.v2', DEMO_PROMOS);
  const [session, setSession] = usePersisted<string | null>('gyw.session.v2', null);
  const [cart, setCart] = usePersisted<string[]>('gyw.cart.v2', []);
  const [featuredIds, setFeatured] = usePersisted(
    'gyw.featured.v2',
    PRODUCTS.filter(p => p.featured).map(p => p.id),
  );
  const [cartOpen, setCartOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const user = users.find(u => u.email === session) ?? null;

  const notify = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(t => (t === msg ? null : t)), 2600);
  }, []);

  const value = useMemo<Store>(() => {
    const pct = user ? tierFor(user.months).pct : 0;
    return {
      products: PRODUCTS,
      featuredIds,
      toggleFeatured: id =>
        setFeatured(f => (f.includes(id) ? f.filter(x => x !== id) : [...f, id])),
      users,
      setUserMonths: (email, months) =>
        setUsers(us => us.map(u => (u.email === email ? { ...u, months: Math.max(0, months) } : u))),
      user,
      login: (email, password) => {
        const found = users.find(u => u.email === email.trim().toLowerCase() && u.password === password);
        if (!found) return 'El mail o la contraseña no coinciden.';
        setSession(found.email);
        return null;
      },
      register: (name, email, password) => {
        const e = email.trim().toLowerCase();
        if (users.some(u => u.email === e)) return 'Ya hay una cuenta con ese mail.';
        if (password.length < 8) return 'La contraseña tiene que tener al menos 8 caracteres.';
        setUsers(us => [...us, { email: e, password, name: name.trim(), admin: false, months: 0, purchases: 0 }]);
        setSession(e);
        return null;
      },
      logout: () => setSession(null),
      promos,
      addPromo: p => {
        const code = p.code.trim().toUpperCase();
        if (!/^[A-Z0-9]{4,16}$/.test(code)) return 'Usá entre 4 y 16 letras o números, sin espacios.';
        if (promos.some(x => x.code === code)) return 'Ese cupón ya existe.';
        if (p.percent < 1 || p.percent > 50) return 'El porcentaje va de 1 a 50.';
        setPromos(ps => [...ps, { ...p, code }]);
        return null;
      },
      togglePromo: code => setPromos(ps => ps.map(p => (p.code === code ? { ...p, active: !p.active } : p))),
      cart,
      addToCart: id => {
        setCart(c => (c.includes(id) ? c : [...c, id]));
        notify('Agregado al carrito');
      },
      removeFromCart: id => setCart(c => c.filter(x => x !== id)),
      clearCart: () => setCart([]),
      cartOpen,
      setCartOpen,
      accountOpen,
      setAccountOpen,
      toast,
      notify,
      priceFor: p => ({ list: p.price, final: p.price * (1 - pct / 100), pct }),
    };
  }, [user, users, promos, cart, featuredIds, cartOpen, accountOpen, toast, notify, setFeatured, setUsers, setSession, setPromos, setCart]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useStore = () => {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore fuera de StoreProvider');
  return s;
};

export const usd = (n: number) => 'US$ ' + Math.round(n).toLocaleString('es-AR');
