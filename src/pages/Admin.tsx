import { useEffect, useState, type FormEvent } from 'react';
import { Lock, Star } from 'lucide-react';
import { usd, useStore, type OrderStatus } from '../store';
import { tierFor } from '../data/catalog';

export default function Admin() {
  const s = useStore();
  const [error, setError] = useState<string | null>(null);
  const isAdmin = !!s.user?.admin;

  useEffect(() => {
    if (!isAdmin) return;
    s.loadCustomers();
    s.loadPromos();
    s.loadOrders();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin]);

  if (!s.user?.admin) {
    return (
      <section className="mx-auto grid max-w-md place-items-center px-5 pt-40 text-center">
        <Lock className="h-8 w-8 text-chrome-400" strokeWidth={1.5} />
        <h1 className="mt-4 font-display text-3xl">Solo administradores</h1>
        <p className="mt-2 text-chrome-400">Entrá con una cuenta de administración para ver el panel.</p>
        <button onClick={() => s.setAccountOpen(true)} className="btn btn-chrome mt-6">Entrar</button>
      </section>
    );
  }

  const addPromo = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const err = await s.addPromo({
      code: String(f.get('code')),
      percent: Number(f.get('percent')),
      firstPurchaseOnly: f.get('first') === 'on',
      active: true,
    });
    setError(err);
    if (!err) {
      form.reset();
      s.notify('Cupón creado');
    }
  };

  return (
    <section className="mx-auto max-w-6xl px-5 pt-32">
      <h1 className="font-display text-4xl">Panel</h1>
      <p className="mt-1 text-chrome-400">Pedidos, cupones, clientes y qué se muestra en la portada.</p>

      <div className="mt-8 grid gap-4 lg:grid-cols-2">
        <Card title="Pedidos" className="lg:col-span-2">
          {s.orders.length === 0 ? (
            <p className="text-sm text-chrome-500">Todavía no hay pedidos. Aparecen acá cuando alguien cierra la compra por WhatsApp.</p>
          ) : (
            <ul className="divide-y divide-white/10">
              {s.orders.map(o => (
                <li key={o.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                  <div className="min-w-0">
                    <p className="text-chrome-100">
                      <span className="font-mono">#{o.id}</span> · {usd(o.total)}
                      {o.source && <span className="text-chrome-500"> · {o.source}</span>}
                    </p>
                    <p className="truncate text-xs text-chrome-500">
                      {new Date(o.createdAt).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' })} · {o.customer ?? 'Sin cuenta'} ·{' '}
                      {o.items.map(id => s.products.find(p => p.id === id)?.ref ?? id).join(', ')}
                    </p>
                  </div>
                  <select
                    value={o.status}
                    onChange={e => s.setOrderStatus(o.id, e.target.value as OrderStatus)}
                    aria-label={`Estado del pedido ${o.id}`}
                    className="rounded-full bg-white/5 px-3 py-1.5 text-xs text-chrome-100 ring-1 ring-white/10 outline-none"
                  >
                    {STATUSES.map(st => <option key={st} value={st} className="bg-carbon-950">{st[0].toUpperCase() + st.slice(1)}</option>)}
                  </select>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-xs text-chrome-500">Los pedidos pagados o entregados cuentan como compra del cliente (por ejemplo, para WELCOME10).</p>
        </Card>

        <Card title="Cupones">
          <form onSubmit={addPromo} className="flex flex-wrap gap-2">
            <input name="code" placeholder="CODIGO" required className="w-32 flex-1 rounded-full bg-white/5 px-4 py-2 uppercase ring-1 ring-white/10 outline-none" />
            <input name="percent" type="number" min={1} max={50} placeholder="%" required className="w-20 rounded-full bg-white/5 px-4 py-2 ring-1 ring-white/10 outline-none" />
            <label className="flex items-center gap-2 px-2 text-sm text-chrome-400">
              <input name="first" type="checkbox" defaultChecked /> Solo 1ª compra
            </label>
            <button className="btn btn-chrome">Crear</button>
          </form>
          {error && <p className="mt-2 text-sm text-red-300">{error}</p>}
          <ul className="mt-4 divide-y divide-white/10">
            {s.promos.map(p => (
              <li key={p.code} className="flex items-center justify-between py-3 text-sm">
                <span>
                  <span className="font-mono text-chrome-100">{p.code}</span>
                  <span className="text-chrome-500"> · {p.percent}%{p.firstPurchaseOnly ? ' · 1ª compra' : ''}</span>
                </span>
                <button
                  onClick={() => s.togglePromo(p.code)}
                  className={`rounded-full px-3 py-1 text-xs ${p.active ? 'bg-chrome-100 text-carbon-950' : 'bg-white/5 text-chrome-500'}`}
                >
                  {p.active ? 'Activo' : 'Pausado'}
                </button>
              </li>
            ))}
          </ul>
        </Card>

        <Card title="Clientes">
          <ul className="divide-y divide-white/10">
            {s.customers.map(u => (
              <li key={u.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                <div className="min-w-0">
                  <p className="truncate text-chrome-100">{u.name}{u.admin && <span className="text-chrome-500"> · admin</span>}</p>
                  <p className="truncate text-xs text-chrome-500">{u.email} · {tierFor(u.months).name} · {u.purchases} {u.purchases === 1 ? 'compra' : 'compras'}</p>
                </div>
                <label className="flex items-center gap-2 text-xs text-chrome-400">
                  Meses
                  <input
                    type="number"
                    min={0}
                    value={u.months}
                    onChange={e => s.setUserMonths(u.id, Number(e.target.value))}
                    className="w-16 rounded-full bg-white/5 px-3 py-1.5 text-chrome-100 ring-1 ring-white/10 outline-none"
                  />
                </label>
              </li>
            ))}
          </ul>
        </Card>

        <Card title="Destacados en la portada" className="lg:col-span-2">
          <p className="mb-3 text-sm text-chrome-500">La portada muestra los primeros tres marcados.</p>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {s.products.map(p => {
              const on = s.featuredIds.includes(p.id);
              return (
                <button
                  key={p.id}
                  onClick={() => s.toggleFeatured(p.id)}
                  aria-pressed={on}
                  className={`flex items-center justify-between rounded-2xl px-4 py-3 text-left text-sm ring-1 transition ${on ? 'bg-white/10 ring-white/30' : 'bg-white/[0.03] ring-white/10'}`}
                >
                  <span>
                    {p.brand} {p.line}
                    <span className="block font-mono text-xs text-chrome-500">{p.ref}</span>
                  </span>
                  <Star className={`h-4 w-4 ${on ? 'fill-chrome-100 text-chrome-100' : 'text-chrome-500'}`} />
                </button>
              );
            })}
          </div>
        </Card>
      </div>
    </section>
  );
}

const STATUSES: OrderStatus[] = ['pendiente', 'pagado', 'entregado', 'cancelado'];

const Card = ({ title, children, className = '' }: { title: string; children: React.ReactNode; className?: string }) => (
  <div className={`glass rounded-3xl p-6 ${className}`}>
    <h2 className="mb-4 font-display text-xl">{title}</h2>
    {children}
  </div>
);
