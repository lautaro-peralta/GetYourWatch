import type { ReactNode } from 'react';
import { ArrowRight, Check, Plus } from 'lucide-react';
import type { Order } from '../store';
import { code, day, daysSince, downloadCsv, floorPrice, unsold, usd, type AdminData, type Run, type Settings, type StockRow } from './data';
import { CountResult, type Open } from './Gestion';
import { Card, Empty, Form, Item, List } from './ui';

export type Tab = 'resumen' | 'relojes' | 'ventas' | 'caja' | 'pedidos' | 'catalogo' | 'clientes' | 'ajustes';
interface Todo { text: string; tab: Tab }

const codes = (rows: { id: number }[]) => rows.map(r => code(r.id)).slice(0, 6).join(', ') + (rows.length > 6 ? ` y ${rows.length - 6} más` : '');
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Lo que conviene resolver, de lo más urgente a lo menos. */
function pending(data: AdminData, orders: Order[]): Todo[] {
  const { settings, stock, sales, cash, products, summary } = data;
  const out: Todo[] = [];
  const add = (rows: { id: number }[], text: string, tab: Tab) => rows.length > 0 && out.push({ text: `${text}: ${codes(rows)}`, tab });
  const alive = stock.filter(r => r.status !== 'vendido');
  const active = sales.filter(v => !v.returned_on);

  const fresh = orders.filter(o => o.status === 'pendiente').length;
  if (fresh) out.push({ text: plural(fresh, 'pedido de la web para responder', 'pedidos de la web para responder'), tab: 'pedidos' });
  const loose = orders.filter(o => (o.status === 'pagado' || o.status === 'entregado') && unsold(o, data).length > 0);
  if (loose.length) out.push({ text: `Pedidos cobrados sin la venta cargada: ${loose.map(o => `#${o.id}`).join(', ')}`, tab: 'pedidos' });
  add(active.filter(v => !v.delivered_on).map(v => ({ id: v.stock_id })), 'Vendidos sin entregar', 'ventas');
  const gone = products.filter(p => p.active && stock.some(r => r.product_id === p.id) && !alive.some(r => r.product_id === p.id));
  if (gone.length) out.push({ text: `Se vendieron todos y siguen en la web: ${gone.map(p => p.ref).join(', ')}`, tab: 'catalogo' });
  add(alive.filter(r => r.status === 'disponible' && !r.published), 'En stock pero ocultos en la web', 'catalogo');
  add(alive.filter(r => r.price < floorPrice(r.cost_usd, settings.min_margin)), `Con precio que deja menos de ${settings.min_margin}%`, 'relojes');
  add(alive.filter(r => (r.days_in_stock ?? 0) > settings.stale_days), `Más de ${settings.stale_days} días sin venderse`, 'relojes');
  add(active.filter(v => !v.invoice_no).map(v => ({ id: v.stock_id })), 'Ventas sin factura', 'ventas');
  add(alive.filter(r => !r.purchase_invoice), 'Sin factura de compra', 'relojes');
  if (daysSince(settings.usd_rate_on) > 7) out.push({ text: `El dólar de referencia es del ${day(settings.usd_rate_on)}`, tab: 'ajustes' });
  const moved = stock.length + sales.length + cash.length > 0;
  if (moved && (!summary.last_count || daysSince(summary.last_count.created_at) > 30)) out.push({ text: 'Hace más de un mes que no cuentan la plata', tab: 'resumen' });
  return out;
}

const Stat = ({ label, value, note }: { label: string; value: ReactNode; note?: string }) => (
  <div className="glass rounded-3xl p-4 sm:p-5">
    <p className="text-sm text-chrome-400">{label}</p>
    <p className="mt-1 font-display text-2xl text-chrome-100 sm:text-3xl">{value}</p>
    {note && <p className="mt-1 text-xs text-chrome-400">{note}</p>}
  </div>
);

export function Resumen({ data, orders, open, go }: { data: AdminData; orders: Order[]; open: (o: Open) => void; go: (t: Tab) => void }) {
  const { summary } = data;
  const count = (s: StockRow['status']) => data.stock.filter(r => r.status === s).length;
  const todo = pending(data, orders);
  const months = summary.months.filter((m, i) => i === 0 || m.sold > 0 || m.expenses > 0);
  const last = summary.last_count;
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <div className="flex flex-wrap gap-2 lg:col-span-2">
        {([['reloj', 'Cargar reloj'], ['venta', 'Cargar venta'], ['movimiento', 'Cargar gasto']] as const).map(([kind, label]) => (
          <button key={kind} type="button" onClick={() => open({ kind })} className="btn btn-chrome"><Plus className="h-4 w-4" />{label}</button>
        ))}
        <button type="button" onClick={() => open({ kind: 'precio' })} className="btn btn-glass">Calcular precio</button>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:col-span-2 lg:grid-cols-4">
        <Stat label="Para vender" value={count('disponible')} note={`${plural(count('reservado'), 'reservado', 'reservados')} · ${count('en camino')} en camino`} />
        <Stat label="Plata en relojes" value={usd(summary.stock_usd)} note="Lo que costaron los que no se vendieron" />
        <Stat label="Plata que debería haber" value={usd(summary.expected_usd)} note="Ventas y aportes, menos relojes, gastos y retiros" />
        <Stat label="Resultado del mes" value={usd(months[0].profit - months[0].expenses)} note={`${plural(months[0].sold, 'venta', 'ventas')} · ganancia menos gastos`} />
      </div>

      <Card title="Para revisar">
        {todo.length === 0 ? (
          <p className="flex items-center gap-2 text-sm text-chrome-300"><Check className="h-4 w-4 text-emerald-200" />Está todo al día.</p>
        ) : (
          <ul className="grid gap-2">
            {todo.map(t => (
              <li key={t.text}>
                <button type="button" onClick={() => (t.tab === 'resumen' ? open({ kind: 'contar' }) : go(t.tab))} className="flex w-full items-center justify-between gap-3 rounded-xl bg-white/5 px-3 py-2.5 text-left text-sm text-chrome-200 transition hover:bg-white/10">
                  {t.text}<ArrowRight className="h-4 w-4 shrink-0 text-chrome-400" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="¿Cierra la caja?" action={<button type="button" onClick={() => open({ kind: 'contar' })} className="btn btn-sm btn-glass">Contar la plata</button>}>
        {last ? (
          <>
            <p className="mb-2 text-sm text-chrome-300">El {day(new Date(last.created_at).toLocaleDateString('sv-SE'))} contaron {usd(last.counted_usd)}.</p>
            <CountResult counted={last.counted_usd} expected={last.expected_usd} />
          </>
        ) : (
          <Empty>Cuenten lo que hay entre efectivo, banco y Mercado Pago. El panel les dice si falta cargar algo.</Empty>
        )}
        {summary.people.length > 0 && (
          <List>
            {summary.people.map(p => (
              <Item key={p.person} title={p.person} detail={`Puso ${usd(p.put_in)} · sacó ${usd(p.taken_out)}`}>
                <span className="tabular-nums text-chrome-100">{usd(p.put_in - p.taken_out)}</span>
              </Item>
            ))}
          </List>
        )}
      </Card>

      <Card title="Mes a mes" className="lg:col-span-2">
        {/* En el celular la tabla no entra: cada mes es un renglón. */}
        <div className="sm:hidden">
          <List>
            {months.map(m => (
              <Item key={m.month} title={`${m.month.slice(5, 7)}/${m.month.slice(0, 4)} · ${plural(m.sold, 'vendido', 'vendidos')}`} detail={`Cobrado ${usd(m.revenue)} · ganancia ${usd(m.profit)} · gastos ${usd(m.expenses)}`}>
                <span className="tabular-nums text-chrome-100">{usd(m.profit - m.expenses)}</span>
              </Item>
            ))}
          </List>
        </div>
        <div className="max-sm:hidden">
          <table className="w-full text-right text-sm tabular-nums">
            <thead className="text-xs text-chrome-400">
              <tr>{['Mes', 'Vendidos', 'Cobrado', 'Ganancia', 'Gastos', 'Resultado'].map(h => <th key={h} scope="col" className="pb-2 font-normal first:text-left">{h}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {months.map(m => (
                <tr key={m.month}>
                  <th scope="row" className="py-2.5 text-left font-normal text-chrome-100">{m.month.slice(5, 7)}/{m.month.slice(0, 4)}</th>
                  <td>{m.sold}</td><td>{usd(m.revenue)}</td><td>{usd(m.profit)}</td><td>{usd(m.expenses)}</td>
                  <td className="text-chrome-100">{usd(m.profit - m.expenses)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

export function Ajustes({ data, run, notify }: { data: AdminData; run: Run; notify: (m: string) => void }) {
  const s = data.settings;
  return (
    <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
      <Card title="Ajustes">
        <Form
          // Al guardar llegan los valores nuevos y el formulario arranca de nuevo con ellos.
          key={JSON.stringify(s)}
          fields={[
            { name: 'usd_rate', label: 'Dólar de referencia, en pesos', type: 'number', required: true, hint: 'Venta del Banco Nación. Con este se calculan los precios en pesos.' },
            { name: 'usd_rate_on', label: 'De qué día es', type: 'date', required: true },
            { name: 'min_margin', label: 'Ganancia mínima, en %', type: 'number', required: true, hint: 'Sobre lo que cobran. Avisa si un precio deja menos.' },
            { name: 'stale_days', label: 'Días para avisar que no se vende', type: 'number', required: true },
            { name: 'warranty_months', label: 'Garantía legal, en meses', type: 'number', required: true, hint: '6 en nuevos, 3 en usados.' },
            { name: 'unit_cap_ars', label: 'Tope por unidad del Monotributo, en pesos', type: 'number', hint: 'Cambia cada seis meses. Si no aplica, dejalo vacío.' },
            { name: 'partners', label: 'Quiénes ponen y sacan plata', required: true, wide: true, hint: 'Separados por coma.' },
          ]}
          initial={{ ...s, partners: s.partners.join(', ') }}
          onSave={async row => {
            const values: Partial<Settings> = { ...row, partners: String(row.partners).split(',').map(x => x.trim()).filter(Boolean) } as Partial<Settings>;
            const error = await run(sb => sb.from('settings').update(values).eq('id', true));
            if (!error) notify('Ajustes guardados');
            return error;
          }}
        />
      </Card>
      <Card title="Copia de los datos">
        <p className="mb-4 text-sm text-chrome-300">Baja un archivo que abre en Excel o Google Sheets. Conviene hacerlo una vez por mes y guardarlo en Drive.</p>
        <div className="flex flex-wrap gap-2">
          {([['relojes', data.stock], ['ventas', data.sales], ['caja', data.cash]] as [string, object[]][]).map(([n, rows]) => (
            <button key={n} type="button" disabled={rows.length === 0} onClick={() => downloadCsv(n, rows)} className="btn btn-sm btn-glass">Bajar {n}</button>
          ))}
        </div>
      </Card>
    </div>
  );
}
