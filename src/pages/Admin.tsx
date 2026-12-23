import { useEffect, useState } from 'react';
import { Lock } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { useStore } from '../store';
import { useAdminData } from '../admin/data';
import { Caja, GestionDialog, Relojes, Ventas, type Open } from '../admin/Gestion';
import { Ajustes, Resumen, type Tab } from '../admin/Resumen';
import { Catalogo, Clientes, Cupones, Pedidos } from '../admin/Tienda';
import { Note } from '../admin/ui';

const TABS: [Tab, string][] = [
  ['resumen', 'Resumen'], ['relojes', 'Relojes'], ['ventas', 'Ventas'], ['caja', 'Caja'],
  ['pedidos', 'Pedidos'], ['catalogo', 'Catálogo'], ['clientes', 'Clientes'], ['ajustes', 'Ajustes'],
];
// Estas funcionan aunque no esté la base de gestión (por ejemplo, en el modo demo).
const WEB: Tab[] = ['pedidos', 'catalogo', 'clientes'];

export default function Admin() {
  const s = useStore();
  const isAdmin = !!s.user?.admin;
  const { data, error, load, run } = useAdminData(isAdmin);
  const [params, setParams] = useSearchParams();
  const [open, setOpen] = useState<Open | null>(null);

  useEffect(() => {
    if (!isAdmin) return;
    s.loadCustomers();
    s.loadPromos();
    s.loadOrders();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin]);

  if (!isAdmin) {
    return (
      <section className="mx-auto grid max-w-md place-items-center px-5 pt-40 text-center">
        <Lock className="h-8 w-8 text-chrome-400" strokeWidth={1.5} />
        <h1 className="mt-4 font-display text-3xl">Solo administradores</h1>
        <p className="mt-2 text-chrome-400">Entrá con una cuenta de administración para ver el panel.</p>
        <button onClick={() => s.setAccountOpen(true)} className="btn btn-chrome mt-6">Entrar</button>
      </section>
    );
  }

  const tabs = s.backend ? TABS : TABS.filter(([t]) => WEB.includes(t));
  const tab = tabs.find(([t]) => t === params.get('ver'))?.[0] ?? tabs[0][0];
  const go = (t: Tab) => setParams({ ver: t });
  const reload = () => {
    s.loadProducts();
    s.loadOrders();
  };

  return (
    <section className="mx-auto max-w-6xl px-4 pt-28 sm:px-5">
      <h1 className="font-display text-4xl">Panel</h1>
      <nav aria-label="Secciones del panel" className="my-5">
        <ul className="grid grid-cols-4 gap-1.5 md:flex">
          {tabs.map(([t, label]) => (
            <li key={t}>
              <button
                type="button"
                aria-current={t === tab ? 'page' : undefined}
                onClick={() => go(t)}
                className={`w-full rounded-full px-1 py-2.5 text-[13px] transition md:px-4 md:text-sm ${t === tab ? 'bg-chrome-100 text-carbon-950' : 'bg-white/5 text-chrome-300 hover:bg-white/10'}`}
              >
                {label}
              </button>
            </li>
          ))}
        </ul>
      </nav>

      {error && (
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <Note tone="bad">{error}</Note>
          <button type="button" onClick={() => void load()} className="btn btn-sm btn-glass">Reintentar</button>
        </div>
      )}
      {!data && !error && !WEB.includes(tab) && <p className="text-sm text-chrome-400">Cargando…</p>}

      {data && tab === 'resumen' && <Resumen data={data} orders={s.orders} open={setOpen} go={go} />}
      {data && tab === 'relojes' && <Relojes data={data} run={run} open={setOpen} notify={s.notify} />}
      {data && tab === 'ventas' && <Ventas data={data} open={setOpen} />}
      {data && tab === 'caja' && <Caja data={data} open={setOpen} />}
      {data && tab === 'ajustes' && <Ajustes data={data} run={run} notify={s.notify} />}
      {tab === 'pedidos' && <Pedidos data={data} open={setOpen} />}
      {tab === 'catalogo' && <Catalogo data={data} run={run} reload={reload} />}
      {tab === 'clientes' && <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2"><Clientes /><Cupones /></div>}

      {open && data && (
        <GestionDialog
          // Cada formulario arranca limpio, también cuando uno abre a otro.
          key={open.kind}
          open={open}
          data={data}
          me={s.user!.name}
          run={run}
          show={setOpen}
          close={() => setOpen(null)}
          done={msg => {
            s.notify(msg);
            reload();
          }}
        />
      )}
    </section>
  );
}
