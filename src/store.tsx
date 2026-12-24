import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { PRODUCTS, tierFor, type Product } from './data/catalog';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  clearLinkState, fetchPublicProducts, getLinkState, getSupabase, hasBackend, maybeSignedIn, onLinkState, sendRecoveryEmail,
} from './lib/supabase';

/* Estado de la tienda. Con Supabase configurado (ver src/lib/supabase.ts) las
   cuentas, el catálogo, los cupones y los pedidos viven en la base y los
   descuentos se calculan allá. Sin Supabase queda el modo demo de siempre:
   todo en localStorage, con cuentas de prueba. */

export interface User {
  id: string;
  email: string;
  name: string;
  admin: boolean;
  /** Compras concretadas en total: definen el nivel del club. */
  purchases: number;
  /** De esas, las que se hicieron por fuera de la web y anotó un administrador. */
  extraPurchases: number;
}
export interface Promo {
  code: string;
  percent: number;
  firstPurchaseOnly: boolean;
  active: boolean;
}
export type OrderStatus = 'pendiente' | 'pagado' | 'entregado' | 'cancelado';
export interface Order {
  id: number;
  createdAt: string;
  status: OrderStatus;
  customer: string | null;
  items: string[];
  source: string | null;
  total: number;
}
export interface Quote {
  subtotal: number;
  pct: number;
  source: string | null;
  total: number;
  promoCode: string | null;
  promoError: string | null;
}
export interface AuthResult {
  error?: string;
  info?: string;
}

interface Backend {
  /** Prepara la conexión cuando se está por necesitar (cuenta o carrito). */
  warmUp: () => void;
  products: Product[];
  loadProducts: () => void;
  featuredIds: string[];
  toggleFeatured: (id: string) => void;
  user: User | null;
  login: (email: string, password: string, captchaToken?: string) => Promise<AuthResult>;
  register: (name: string, email: string, password: string, captchaToken?: string) => Promise<AuthResult>;
  logout: () => Promise<void>;
  /* Olvidé mi contraseña: mail con link y, al volver, elegir una nueva */
  sendReset: (email: string, captchaToken?: string) => Promise<AuthResult>;
  recovering: boolean;
  /* Aviso cuando un link del mail no se pudo usar (vencido, otro navegador) */
  linkError: string | null;
  clearLinkError: () => void;
  updatePassword: (password: string) => Promise<AuthResult>;
  endRecovery: () => void;
  customers: User[];
  loadCustomers: () => void;
  setExtraPurchases: (id: string, n: number) => void;
  promos: Promo[];
  loadPromos: () => void;
  addPromo: (p: Promo) => Promise<string | null>;
  togglePromo: (code: string) => void;
  orders: Order[];
  loadOrders: () => void;
  setOrderStatus: (id: number, status: OrderStatus) => void;
  quote: (ids: string[], code: string | null) => Promise<Quote>;
  placeOrder: (ids: string[], code: string | null) => Promise<Quote & { orderId: number | null }>;
}

interface Store extends Backend {
  backend: boolean;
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

const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

function usePersisted<T>(key: string, initial: T) {
  const [value, setValue] = useState(initial);
  const loaded = useRef(false);
  // Se lee después del primer render: el HTML prearmado no conoce lo guardado y tiene que coincidir.
  useIsoLayoutEffect(() => {
    try {
      const raw = localStorage.getItem(key);
      if (raw) setValue(JSON.parse(raw) as T);
    } catch {
      /* dato roto o modo privado: queda el valor inicial */
    }
  }, [key]);
  useEffect(() => {
    if (!loaded.current) {
      loaded.current = true; // este valor todavía es el inicial: no pisar lo guardado
      return;
    }
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* modo privado: seguimos sin persistir */
    }
  }, [key, value]);
  return [value, setValue] as const;
}

const checkPromo = (p: Promo) => {
  const code = p.code.trim().toUpperCase();
  if (!/^[A-Z0-9]{4,16}$/.test(code)) return { error: 'Usá entre 4 y 16 letras o números, sin espacios.' };
  if (p.percent < 1 || p.percent > 50) return { error: 'El porcentaje va de 1 a 50.' };
  return { code };
};

const whole = (n: number) => Math.max(0, Math.floor(n) || 0);
const withExtra = <T extends { purchases: number; extraPurchases: number }>(u: T, n: number): T => ({
  ...u, purchases: u.purchases - u.extraPurchases + whole(n), extraPurchases: whole(n),
});

/* ───────────────────────── Supabase ───────────────────────── */

type ProductRow = {
  id: string; brand: string; line: string; ref: string; nickname: string | null; movement: Product['movement'];
  style: Product['style']; price: number; featured: boolean; image: string; photo: Product['photo']; blurb: string;
  specs: [string, string][]; details: [string, string][];
};
const fromRow = (r: ProductRow): Product => ({ ...r, nickname: r.nickname ?? undefined, price: Number(r.price) });

type QuoteRow = { subtotal: number; pct: number; source: string | null; total: number; promo_code: string | null; promo_error: string | null; order_id?: number };
const fromQuote = (q: QuoteRow): Quote => ({
  subtotal: Number(q.subtotal), pct: q.pct, source: q.source, total: Number(q.total), promoCode: q.promo_code, promoError: q.promo_error,
});

const OFFLINE = 'No pudimos conectarnos. Revisá tu conexión y probá de nuevo.';
const AUTH_ERRORS: [RegExp, string][] = [
  [/invalid login credentials/i, 'El mail o la contraseña no coinciden.'],
  [/email not confirmed/i, 'Todavía no confirmaste tu mail. Revisá tu casilla (y el spam).'],
  [/already registered|already exists/i, 'Ya hay una cuenta con ese mail.'],
  [/email.*invalid|invalid.*email/i, 'Ese mail no parece válido. Revisalo.'],
  [/sending.*email|confirmation email/i, 'No pudimos mandarte el mail de confirmación. Probá en un rato o escribinos por WhatsApp.'],
  [/captcha/i, 'No pudimos comprobar que no seas un bot. Esperá un segundo y probá de nuevo.'],
  [/different from the old/i, 'La contraseña nueva tiene que ser distinta de la anterior.'],
  [/session missing|session.*expired|invalid.*(code|flow)/i, 'El link venció o ya se usó. Pedí uno nuevo.'],
  [/password/i, 'La contraseña tiene que tener al menos 8 caracteres.'],
  [/rate limit|too many/i, 'Demasiados intentos. Probá de nuevo en unos minutos.'],
  [/fetch|network/i, OFFLINE],
];
const authError = (msg: string) => AUTH_ERRORS.find(([re]) => re.test(msg))?.[1] ?? 'No se pudo completar. Probá de nuevo.';

function useSupabaseBackend(notify: (m: string) => void): Backend {
  const [products, setProducts] = useState<Product[]>(PRODUCTS);
  const [uid, setUid] = useState<string | null | undefined>(undefined); // undefined: todavía no se sabe
  const [link, setLink] = useState(getLinkState);
  useEffect(() => onLinkState(() => setLink(getLinkState())), []);
  const [user, setUser] = useState<User | null>(null);
  const [customers, setCustomers] = useState<User[]>([]);
  const [promos, setPromos] = useState<Promo[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);

  // Cliente de supabase-js, a pedido. La primera vez queda escuchando la sesión.
  const conn = useRef<Promise<SupabaseClient> | null>(null);
  const connect = useCallback(() => {
    conn.current ??= getSupabase().then(
      sb => {
        // No se llama a la base dentro del callback: el perfil se carga en el efecto de abajo.
        sb.auth.onAuthStateChange((_e, session) => setUid(session?.user.id ?? null));
        return sb;
      },
      e => {
        conn.current = null;
        throw e;
      },
    );
    return conn.current;
  }, []);

  const loadProducts = useCallback(async () => {
    try {
      // Un admin puede leer también los ocultos: acá no, para que vea la tienda igual que un cliente.
      const rows = conn.current
        ? (await (await conn.current).from('products').select('*').eq('active', true).order('sort').throwOnError()).data
        : await fetchPublicProducts();
      if (rows) setProducts((rows as ProductRow[]).map(fromRow));
    } catch {
      /* sin conexión: queda el catálogo que ya estaba */
    }
  }, []);

  useEffect(() => {
    if (maybeSignedIn()) connect().catch(() => setUid(null));
    else setUid(null);
  }, [connect]);

  const loadUser = useCallback(async () => {
    if (!uid) return setUser(null);
    const sb = await connect();
    const [{ data: p }, { count }] = await Promise.all([
      sb.from('profiles').select('id, email, name, is_admin, extra_purchases').eq('id', uid).single(),
      sb.from('orders').select('id', { count: 'exact', head: true }).eq('user_id', uid).in('status', ['pagado', 'entregado']),
    ]);
    if (!p) return setUser(null);
    setUser({ id: p.id, email: p.email, name: p.name, admin: p.is_admin, purchases: (count ?? 0) + p.extra_purchases, extraPurchases: p.extra_purchases });
  }, [connect, uid]);

  useEffect(() => {
    if (uid === undefined) return;
    loadUser();
    loadProducts();
  }, [uid, loadUser, loadProducts]);

  const fail = (what: string) => notify(`No se pudo ${what}. Probá de nuevo.`);

  return {
    warmUp: () => void connect().catch(() => {}),
    products,
    loadProducts,
    featuredIds: products.filter(p => p.featured).map(p => p.id),
    toggleFeatured: async id => {
      const p = products.find(x => x.id === id);
      if (!p) return;
      setProducts(ps => ps.map(x => (x.id === id ? { ...x, featured: !x.featured } : x)));
      const { error } = await (await connect()).from('products').update({ featured: !p.featured }).eq('id', id);
      if (error) {
        fail('guardar el destacado');
        loadProducts();
      }
    },
    user,
    login: async (email, password, captchaToken) => {
      const sb = await connect().catch(() => null);
      if (!sb) return { error: OFFLINE };
      const { error } = await sb.auth.signInWithPassword({ email: email.trim().toLowerCase(), password, options: { captchaToken } });
      return error ? { error: authError(error.message) } : {};
    },
    register: async (name, email, password, captchaToken) => {
      if (password.length < 8) return { error: 'La contraseña tiene que tener al menos 8 caracteres.' };
      const sb = await connect().catch(() => null);
      if (!sb) return { error: OFFLINE };
      const { data, error } = await sb.auth.signUp({
        email: email.trim().toLowerCase(),
        password,
        options: { data: { name: name.trim() }, emailRedirectTo: location.origin + location.pathname, captchaToken },
      });
      if (error) return { error: authError(error.message) };
      // Supabase no avisa si el mail ya existía (para no revelar cuentas): devuelve un usuario sin identidades.
      if (data.user && data.user.identities?.length === 0) return { error: 'Ya hay una cuenta con ese mail.' };
      if (!data.session) return { info: 'Te mandamos un mail para confirmar la cuenta. Abrí el enlace y volvé a entrar.' };
      return {};
    },
    logout: async () => {
      await (await connect()).auth.signOut();
    },
    sendReset: async (email, captchaToken) => {
      const { error } = await sendRecoveryEmail(email.trim().toLowerCase(), captchaToken).catch(() => ({ error: { message: 'network' } }));
      if (error) return { error: authError(error.message) };
      // Mismo mensaje exista o no la cuenta, para no revelar qué mails están registrados.
      return { info: 'Si hay una cuenta con ese mail, te llega un link para elegir una contraseña nueva.' };
    },
    recovering: link.recovering,
    linkError: link.error,
    clearLinkError: () => {
      clearLinkState({ error: null });
      setLink(getLinkState());
    },
    updatePassword: async password => {
      if (password.length < 8) return { error: 'La contraseña tiene que tener al menos 8 caracteres.' };
      const sb = await connect().catch(() => null);
      if (!sb) return { error: OFFLINE };
      const { error } = await sb.auth.updateUser({ password });
      return error ? { error: authError(error.message) } : {};
    },
    endRecovery: () => {
      clearLinkState({ recovering: false });
      setLink(getLinkState());
    },
    customers,
    loadCustomers: async () => {
      const { data, error } = await (await connect()).rpc('admin_customers');
      if (error) return fail('cargar los clientes');
      setCustomers(
        (data as { id: string; email: string; name: string; is_admin: boolean; purchases: number; extra_purchases: number }[]).map(c => ({
          id: c.id, email: c.email, name: c.name, admin: c.is_admin, purchases: c.purchases, extraPurchases: c.extra_purchases,
        })),
      );
    },
    setExtraPurchases: async (id, n) => {
      setCustomers(cs => cs.map(c => (c.id === id ? withExtra(c, n) : c)));
      const { error } = await (await connect()).from('profiles').update({ extra_purchases: whole(n) }).eq('id', id);
      if (error) fail('guardar las compras');
      else if (id === user?.id) loadUser();
    },
    promos,
    loadPromos: async () => {
      const { data, error } = await (await connect()).from('promos').select('*').order('created_at');
      if (error) return fail('cargar los cupones');
      setPromos(data.map(p => ({ code: p.code, percent: p.percent, firstPurchaseOnly: p.first_purchase_only, active: p.active })));
    },
    addPromo: async p => {
      const c = checkPromo(p);
      if (c.error) return c.error;
      const row = { code: c.code!, percent: p.percent, first_purchase_only: p.firstPurchaseOnly, active: true };
      const { error } = await (await connect()).from('promos').insert(row);
      if (error) return error.code === '23505' ? 'Ese cupón ya existe.' : 'No se pudo crear el cupón.';
      setPromos(ps => [...ps, { ...p, code: c.code!, active: true }]);
      return null;
    },
    togglePromo: async code => {
      const p = promos.find(x => x.code === code);
      if (!p) return;
      setPromos(ps => ps.map(x => (x.code === code ? { ...x, active: !x.active } : x)));
      const { error } = await (await connect()).from('promos').update({ active: !p.active }).eq('code', code);
      if (error) fail('cambiar el cupón');
    },
    orders,
    loadOrders: async () => {
      const { data, error } = await (await connect())
        .from('orders')
        .select('id, created_at, status, discount_source, total, profiles(name, email), order_items(product_id)')
        .order('created_at', { ascending: false })
        .limit(50);
      if (error) return fail('cargar los pedidos');
      setOrders(
        data.map(o => {
          const prof = o.profiles as unknown as { name: string; email: string } | null;
          return {
            id: o.id, createdAt: o.created_at, status: o.status as OrderStatus,
            customer: prof ? `${prof.name} · ${prof.email}` : null,
            items: (o.order_items as { product_id: string }[]).map(i => i.product_id),
            source: o.discount_source, total: Number(o.total),
          };
        }),
      );
    },
    setOrderStatus: async (id, status) => {
      setOrders(os => os.map(o => (o.id === id ? { ...o, status } : o)));
      const { error } = await (await connect()).from('orders').update({ status }).eq('id', id);
      if (error) fail('cambiar el estado del pedido');
    },
    quote: async (ids, code) => {
      const { data, error } = await (await connect()).rpc('quote_cart', { product_ids: ids, promo_code: code });
      if (error) throw error;
      return fromQuote(data as QuoteRow);
    },
    placeOrder: async (ids, code) => {
      const { data, error } = await (await connect()).rpc('place_order', { product_ids: ids, promo_code: code });
      if (error) throw error;
      const q = data as QuoteRow;
      return { ...fromQuote(q), orderId: q.order_id ?? null };
    },
  };
}

/* ───────────────────────── Demo (sin backend) ───────────────────────── */

type DemoUser = Omit<User, 'id'> & { password: string };
const DEMO_USERS: DemoUser[] = [
  { email: 'nuevo@gyw.com', password: 'demo1234', name: 'Lucas Gómez', admin: false, purchases: 0, extraPurchases: 0 },
  { email: 'oro@gyw.com', password: 'demo1234', name: 'Valentina Ríos', admin: false, purchases: 3, extraPurchases: 0 },
  { email: 'admin@gyw.com', password: 'demo1234', name: 'Administración', admin: true, purchases: 5, extraPurchases: 0 },
];
const DEMO_PROMOS: Promo[] = [
  { code: 'WELCOME10', percent: 10, firstPurchaseOnly: true, active: true },
  { code: 'FIRST15', percent: 15, firstPurchaseOnly: true, active: false },
];
const toUser = ({ password: _pw, ...u }: DemoUser): User => ({ ...u, id: u.email });

function useDemoBackend(): Backend {
  const [users, setUsers] = usePersisted('gyw.users.v3', DEMO_USERS);
  const [promos, setPromos] = usePersisted('gyw.promos.v2', DEMO_PROMOS);
  const [session, setSession] = usePersisted<string | null>('gyw.session.v2', null);
  const [orders, setOrders] = usePersisted<Order[]>('gyw.orders.v1', []);
  const [featuredIds, setFeatured] = usePersisted('gyw.featured.v2', PRODUCTS.filter(p => p.featured).map(p => p.id));
  const found = users.find(u => u.email === session);
  const user = found ? toUser(found) : null;

  const quote = (ids: string[], code: string | null): Quote => {
    const subtotal = PRODUCTS.filter(p => ids.includes(p.id)).reduce((a, p) => a + p.price, 0);
    const tier = user ? tierFor(user.purchases) : null;
    let promo: Promo | undefined;
    let promoError: string | null = null;
    if (code) {
      promo = promos.find(p => p.code === code.trim().toUpperCase() && p.active);
      if (!promo) promoError = 'Ese cupón no existe o ya venció.';
      else if (promo.firstPurchaseOnly && user && user.purchases > 0) {
        promoError = 'Ese cupón es solo para la primera compra.';
        promo = undefined;
      }
    }
    // Se aplica el mejor descuento, no se acumulan.
    const pct = Math.max(tier?.pct ?? 0, promo?.percent ?? 0);
    const source = pct === 0 ? null : promo && promo.percent >= (tier?.pct ?? 0) ? `Cupón ${promo.code}` : `Nivel ${tier?.name}`;
    return { subtotal, pct, source, total: subtotal * (1 - pct / 100), promoCode: promo?.code ?? null, promoError };
  };

  return {
    warmUp: () => {},
    products: PRODUCTS,
    loadProducts: () => {},
    featuredIds,
    toggleFeatured: id => setFeatured(f => (f.includes(id) ? f.filter(x => x !== id) : [...f, id])),
    user,
    login: async (email, password) => {
      const u = users.find(x => x.email === email.trim().toLowerCase() && x.password === password);
      if (!u) return { error: 'El mail o la contraseña no coinciden.' };
      setSession(u.email);
      return {};
    },
    register: async (name, email, password) => {
      const e = email.trim().toLowerCase();
      if (users.some(u => u.email === e)) return { error: 'Ya hay una cuenta con ese mail.' };
      if (password.length < 8) return { error: 'La contraseña tiene que tener al menos 8 caracteres.' };
      setUsers(us => [...us, { email: e, password, name: name.trim(), admin: false, purchases: 0, extraPurchases: 0 }]);
      setSession(e);
      return {};
    },
    logout: async () => setSession(null),
    sendReset: async () => ({ info: 'En la demo no se mandan mails. Usá las cuentas de prueba (clave demo1234).' }),
    recovering: false,
    linkError: null,
    clearLinkError: () => {},
    updatePassword: async () => ({}),
    endRecovery: () => {},
    customers: users.map(toUser),
    loadCustomers: () => {},
    setExtraPurchases: (id, n) => setUsers(us => us.map(u => (u.email === id ? withExtra(u, n) : u))),
    promos,
    loadPromos: () => {},
    addPromo: async p => {
      const c = checkPromo(p);
      if (c.error) return c.error;
      if (promos.some(x => x.code === c.code)) return 'Ese cupón ya existe.';
      setPromos(ps => [...ps, { ...p, code: c.code! }]);
      return null;
    },
    togglePromo: code => setPromos(ps => ps.map(p => (p.code === code ? { ...p, active: !p.active } : p))),
    orders,
    loadOrders: () => {},
    setOrderStatus: (id, status) => setOrders(os => os.map(o => (o.id === id ? { ...o, status } : o))),
    quote: async (ids, code) => quote(ids, code),
    placeOrder: async (ids, code) => {
      const q = quote(ids, code);
      const id = (orders[0]?.id ?? 0) + 1;
      setOrders(os => [
        { id, createdAt: new Date().toISOString(), status: 'pendiente', customer: user ? `${user.name} · ${user.email}` : null, items: ids, source: q.source, total: q.total },
        ...os,
      ]);
      return { ...q, orderId: id };
    },
  };
}

/* ───────────────────────── Provider ───────────────────────── */

const Ctx = createContext<Store | null>(null);
// Se elige una sola vez, al cargar: nunca cambia entre renders.
const useBackend = hasBackend ? useSupabaseBackend : (_n: (m: string) => void) => useDemoBackend();

export function StoreProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = usePersisted<string[]>('gyw.cart.v2', []);
  const [cartOpen, setCartOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(t => (t === msg ? null : t)), 2600);
  }, []);

  const b = useBackend(notify);
  const { warmUp } = b;
  const openCart = useCallback((v: boolean) => { if (v) warmUp(); setCartOpen(v); }, [warmUp]);
  const openAccount = useCallback((v: boolean) => { if (v) warmUp(); setAccountOpen(v); }, [warmUp]);
  const validCart = useMemo(() => cart.filter(id => b.products.some(p => p.id === id)), [cart, b.products]);

  const value: Store = {
    ...b,
    backend: hasBackend,
    cart: validCart,
    addToCart: id => {
      setCart(c => (c.includes(id) ? c : [...c, id]));
      notify('Agregado al carrito');
    },
    removeFromCart: id => setCart(c => c.filter(x => x !== id)),
    clearCart: () => setCart([]),
    cartOpen,
    setCartOpen: openCart,
    accountOpen,
    setAccountOpen: openAccount,
    toast,
    notify,
    priceFor: p => {
      const pct = b.user ? tierFor(b.user.purchases).pct : 0;
      return { list: p.price, final: p.price * (1 - pct / 100), pct };
    },
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useStore = () => {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore fuera de StoreProvider');
  return s;
};

export const usd = (n: number) => 'US$ ' + Math.round(n).toLocaleString('es-AR');
