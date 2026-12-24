import { useState, type ReactNode } from 'react';
import { Plus } from 'lucide-react';
import { TIERS } from '../data/catalog';
import {
  ars, code, day, floorPrice, money, pct, today, usd,
  type AdminData, type CashRow, type Currency, type Run, type SaleRow, type Settings, type StockRow, type StockStatus,
} from './data';
import { Card, Chip, Dialog, Empty, Filters, Form, Item, List, Note, type Field, type Row, type Tone, type Values } from './ui';

/* Relojes, ventas y caja. */

export type Open =
  | { kind: 'reloj'; row?: StockRow }
  | { kind: 'venta'; row?: SaleRow; stockId?: number; productId?: string; orderId?: number; amount?: number; customer?: string }
  | { kind: 'movimiento'; row?: CashRow }
  | { kind: 'precio' }
  | { kind: 'contar' }
  | { kind: 'ultimo'; productId: string; name: string };

const TONE: Record<StockStatus, Tone> = { disponible: 'ok', reservado: 'warn', 'en camino': 'info', vendido: 'off' };
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const name = (r: { brand: string; line: string; ref: string }) => `${r.brand} ${r.line} · ${r.ref}`;
const dots = (...parts: (ReactNode | false | null | undefined)[]) => parts.filter(Boolean).join(' · ');
const CURRENCIES: [string, string][] = [['USD', 'Dólares'], ['ARS', 'Pesos']];
const PICK: [string, string] = ['', 'Elegí…'];
const inPesos = (v: Values) => v.currency === 'ARS';
const Add = ({ onClick, children }: { onClick: () => void; children: ReactNode }) => (
  <button type="button" onClick={onClick} className="btn btn-sm btn-chrome"><Plus className="h-4 w-4" />{children}</button>
);

/** Qué deja un precio y qué conviene mirar antes de decir que sí. */
function PriceCheck({ cost, price, rate, settings, web = false }: { cost: number; price: number; rate: number; settings: Settings; web?: boolean }) {
  if (!(price > 0) || !(cost >= 0)) return null;
  const gain = price - cost;
  const floor = floorPrice(cost, settings.min_margin);
  const best = Math.max(...TIERS.map(t => t.pct));
  const over = settings.unit_cap_ars !== null && price * rate > settings.unit_cap_ars;
  return (
    <>
      <Note tone={gain < 0 ? 'bad' : price < floor ? 'warn' : 'ok'}>
        {gain < 0 ? `Perdés ${usd(-gain)}.` : `Ganás ${usd(gain)} (${pct(gain / price)} de lo que cobrás).`}
        {price < floor && ` Para ganar al menos ${settings.min_margin}%, no bajes de ${usd(Math.ceil(floor))}.`}
      </Note>
      {web && (
        <Note>Con el descuento más alto de la web ({best}%) cobrás {usd(price * (1 - best / 100))} y te quedan {usd(price * (1 - best / 100) - cost)}.</Note>
      )}
      {over && (
        <Note tone="warn">
          Son {ars(price * rate)}: pasa el tope por unidad del Monotributo ({ars(settings.unit_cap_ars!)}). Hablalo con el contador antes de facturar.
        </Note>
      )}
    </>
  );
}

/* ───────────── Listas ───────────── */

const STATES: StockStatus[] = ['disponible', 'reservado', 'en camino', 'vendido'];

export function Relojes({ data, run, open, notify }: { data: AdminData; run: Run; open: (o: Open) => void; notify: (m: string) => void }) {
  const [state, setState] = useState<StockStatus | 'todos'>('todos');
  const rows = data.stock.filter(r => state === 'todos' || r.status === state);
  const arrived = async (r: StockRow) => notify((await run(sb => sb.from('stock').update({ arrived_on: today() }).eq('id', r.id))) ?? `${code(r.id)} ya está en stock`);
  return (
    <Card
      title="Relojes"
      action={
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => open({ kind: 'precio' })} className="btn btn-sm btn-glass">Calcular precio</button>
          <Add onClick={() => open({ kind: 'reloj' })}>Cargar reloj</Add>
        </div>
      }
    >
      {data.stock.length === 0 ? (
        <Empty>Cada reloj que compren se carga acá, uno por uno. El panel le da un código (R1, R2…) para reconocerlo.</Empty>
      ) : (
        <>
          <Filters
            value={state}
            onChange={setState}
            options={[['todos', 'Todos', data.stock.length], ...STATES.map(s => [s, cap(s), data.stock.filter(r => r.status === s).length] as [StockStatus, string, number])]}
          />
          {rows.length === 0 && <Empty>No hay ninguno en este estado.</Empty>}
          <List>
            {rows.map(r => (
              <Item
                key={r.id}
                label={`Editar ${code(r.id)}`}
                onEdit={() => open({ kind: 'reloj', row: r })}
                title={<><span className="font-mono text-chrome-400">{code(r.id)}</span> {name(r)}</>}
                detail={dots(
                  `Costó ${usd(r.cost_usd)}`,
                  r.status !== 'vendido' && `se vende a ${usd(r.price)}`,
                  r.reserved_for && `para ${r.reserved_for}`,
                  r.days_in_stock !== null && `${r.days_in_stock} ${r.days_in_stock === 1 ? 'día' : 'días'} en stock`,
                  r.serial && `serie ${r.serial}`,
                )}
              >
                <Chip tone={TONE[r.status]}>{cap(r.status)}</Chip>
                {r.status === 'en camino' && <button type="button" onClick={() => arrived(r)} className="btn btn-sm btn-glass">Ya llegó</button>}
                {r.status !== 'vendido' && <button type="button" onClick={() => open({ kind: 'venta', stockId: r.id })} className="btn btn-sm btn-glass">Vender</button>}
              </Item>
            ))}
          </List>
        </>
      )}
    </Card>
  );
}

export function Ventas({ data, open }: { data: AdminData; open: (o: Open) => void }) {
  return (
    <Card title="Ventas" action={<Add onClick={() => open({ kind: 'venta' })}>Cargar venta</Add>}>
      {data.sales.length === 0 ? (
        <Empty>Cuando vendan un reloj, cárguenlo acá: el panel calcula la ganancia y hasta cuándo tiene garantía.</Empty>
      ) : (
        <List>
          {data.sales.map(v => (
            <Item
              key={v.id}
              label={`Editar la venta de ${code(v.stock_id)} a ${v.customer}`}
              onEdit={() => open({ kind: 'venta', row: v })}
              title={<><span className="font-mono text-chrome-400">{code(v.stock_id)}</span> {name(v)}</>}
              detail={dots(
                day(v.sold_on), v.customer, `${money(v.amount, v.currency)}${v.currency === 'ARS' ? ` (${usd(v.amount_usd)})` : ''}`, v.method,
                v.order_id && `pedido #${v.order_id}`,
                v.invoice_no ? `factura ${v.invoice_no}` : 'sin factura',
                v.warranty_until && `garantía legal hasta el ${day(v.warranty_until)}`,
              )}
            >
              {v.returned_on
                ? <Chip tone="off">Devuelto</Chip>
                : <><Chip tone={v.delivered_on ? 'off' : 'info'}>{v.delivered_on ? 'Entregado' : 'Falta entregar'}</Chip><Chip tone={v.profit_usd! < 0 ? 'bad' : 'ok'}>{v.profit_usd! < 0 ? 'Pérdida' : 'Ganancia'} {usd(Math.abs(v.profit_usd!))}</Chip></>}
            </Item>
          ))}
        </List>
      )}
    </Card>
  );
}

export function Caja({ data, open }: { data: AdminData; open: (o: Open) => void }) {
  return (
    <Card title="Caja" action={<Add onClick={() => open({ kind: 'movimiento' })}>Cargar movimiento</Add>}>
      <p className="mb-2 text-sm text-chrome-400">Gastos, plata que ponen y plata que sacan. Las compras y las ventas de relojes no van acá: se suman solas.</p>
      {data.cash.length === 0 ? (
        <Empty>Todavía no hay movimientos. Un buen primero: cuánto puso cada uno para arrancar.</Empty>
      ) : (
        <List>
          {data.cash.map(c => (
            <Item
              key={c.id}
              label={`Editar ${c.detail}`}
              onEdit={() => open({ kind: 'movimiento', row: c })}
              title={c.detail}
              detail={dots(day(c.moved_on), c.person, c.currency === 'ARS' && `${ars(c.amount)} a ${ars(c.rate!)} por dólar`, c.kind === 'gasto' && (c.receipt ? 'con comprobante' : 'sin comprobante'))}
            >
              <Chip tone="off">{cap(c.kind)}</Chip>
              <span className="min-w-20 text-right tabular-nums text-chrome-100">{c.amount_usd > 0 && '+'}{usd(c.amount_usd)}</span>
            </Item>
          ))}
        </List>
      )}
    </Card>
  );
}

/* ───────────── Formularios ───────────── */

export function GestionDialog({ open: o, data, me, run, close, show: open, done }: {
  open: Open; data: AdminData; run: Run;
  /** Nombre de quien está usando el panel. */
  me: string;
  close: () => void; show: (o: Open) => void;
  /** Avisa que se guardó y refresca lo que muestra la tienda. */
  done: (msg: string) => void;
}) {
  const { settings } = data;
  const finish = (msg: string) => (error: string | null) => {
    if (!error) {
      close();
      done(msg);
    }
    return error;
  };

  if (o.kind === 'reloj') {
    const r = o.row;
    const fields: Field[] = [
      { name: 'product_id', label: 'Modelo', type: 'select', wide: true, required: true, options: [...(r ? [] : [PICK]), ...data.products.map(p => [p.id, name(p)] as [string, string])], hint: r ? undefined : 'Si es un modelo nuevo, primero cargalo en Catálogo.' },
      { name: 'cost_usd', label: 'Costo total en dólares', type: 'number', required: true, hint: 'Todo sumado hasta tenerlo en la mano: reloj, envío e impuestos.' },
      { name: 'bought_on', label: 'Fecha de compra', type: 'date', required: true, preview: true },
      { name: 'arrived_on', label: 'Llegó el', type: 'date', hint: 'Si está en camino, dejalo vacío.' },
      { name: 'supplier', label: 'Proveedor', options: [...new Set(data.stock.flatMap(x => x.supplier ?? []))] },
      { name: 'serial', label: 'Número de serie', hint: 'Está grabado atrás. Sirve para la garantía.' },
      { name: 'reserved_for', label: 'Reservado para', show: () => r?.status !== 'vendido' },
      { name: 'purchase_invoice', label: 'Tengo la factura de compra', type: 'check' },
      { name: 'brand_warranty', label: 'Vino con la garantía de la marca sellada', type: 'check' },
      { name: 'notes', label: 'Notas', type: 'area' },
    ];
    return (
      <Dialog title={r ? `Reloj ${code(r.id)}` : 'Cargar reloj'} onClose={close}>
        <Form
          fields={fields}
          initial={{ bought_on: today(), arrived_on: null, ...r }}
          onSave={async row => finish(r ? 'Reloj guardado' : 'Reloj cargado')(await run(sb => (r ? sb.from('stock').update(row).eq('id', r.id) : sb.from('stock').insert(row as object))))}
          onDelete={r && (async () => finish('Reloj borrado')(await run(sb => sb.from('stock').delete().eq('id', r.id))))}
        >
          {v => r?.status !== 'vendido' && v.cost_usd !== '' && (
            <PriceCheck cost={Number(v.cost_usd)} price={data.products.find(p => p.id === v.product_id)?.price ?? 0} rate={settings.usd_rate} settings={settings} web />
          )}
        </Form>
      </Dialog>
    );
  }

  if (o.kind === 'venta') {
    const v = o.row;
    // Los de un pedido se ofrecen primero por modelo; si no hay, se puede elegir cualquiera.
    const free = data.stock.filter(s => s.status !== 'vendido' || s.id === v?.stock_id);
    const match = o.productId ? free.filter(s => s.product_id === o.productId) : free;
    const choices = [...match, ...free.filter(s => !match.includes(s))];
    if (choices.length === 0 || (o.productId && match.length === 0)) {
      return (
        <Dialog title="Cargar venta" onClose={close}>
          <p className="mb-4 text-sm text-chrome-300">{o.productId ? 'No hay ninguno de ese modelo en stock.' : 'No hay relojes para vender.'} Primero cargá el reloj, aunque todavía esté en camino.</p>
          <button type="button" onClick={() => open({ kind: 'reloj' })} className="btn btn-chrome">Cargar reloj</button>
        </Dialog>
      );
    }
    // Si no se sabe cuál es, que lo elija: vender el equivocado desordena costos y stock.
    const first = choices.find(s => s.id === o.stockId) ?? (match.length === 1 ? match[0] : undefined);
    const fields: Field[] = [
      { name: 'stock_id', label: 'Reloj', type: 'select', wide: true, required: true, options: [...(v ? [] : [PICK]), ...choices.map(s => [String(s.id), `${code(s.id)} · ${name(s)}${s.status === 'disponible' || s.status === 'vendido' ? '' : ` (${s.status}${s.reserved_for ? `, ${s.reserved_for}` : ''})`}`] as [string, string])] },
      { name: 'customer', label: 'Cliente', required: true },
      { name: 'contact', label: 'Teléfono o mail' },
      { name: 'amount', label: 'Cuánto cobraste', type: 'number', required: true },
      { name: 'currency', label: 'En qué moneda', type: 'select', options: CURRENCIES },
      { name: 'rate', label: 'Dólar del día', type: 'number', required: true, show: inPesos, hint: 'A cuánto tomaste el dólar en esta venta.' },
      { name: 'method', label: 'Cómo pagó', required: true, options: ['Efectivo', 'Transferencia', 'Mercado Pago', 'Tarjeta'], preview: true },
      { name: 'sold_on', label: 'Fecha de venta', type: 'date', required: true },
      { name: 'delivered_on', label: 'Entregado el', type: 'date', hint: 'Desde ese día corre la garantía legal.' },
      { name: 'invoice_no', label: 'Número de factura' },
      ...(v ? [{ name: 'returned_on', label: 'Devuelto el', type: 'date', hint: 'Solo si lo devolvieron y reintegraste la plata.' } as Field] : []),
      { name: 'notes', label: 'Notas', type: 'area' },
    ];
    const save = async (row: Row) => {
      const stockId = Number(row.stock_id);
      const sold = data.stock.find(s => s.id === stockId)!;
      const error = await run(sb => {
        const values = { ...row, stock_id: stockId, ...(v ? {} : { order_id: o.orderId ?? null }) };
        return v ? sb.from('sales').update(values).eq('id', v.id) : sb.from('sales').insert(values);
      });
      if (error) return error;
      done(v ? 'Venta guardada' : 'Venta cargada');
      const left = data.stock.some(s => s.product_id === sold.product_id && s.status !== 'vendido' && s.id !== stockId);
      if (!v && sold.published && !left) open({ kind: 'ultimo', productId: sold.product_id, name: name(sold) });
      else close();
      return null;
    };
    return (
      <Dialog title={v ? 'Venta' : 'Cargar venta'} onClose={close}>
        <Form
          fields={fields}
          initial={{ sold_on: today(), currency: 'USD', customer: o.customer ?? first?.reserved_for ?? null, amount: o.amount ?? null, ...v, rate: v?.rate ?? settings.usd_rate, stock_id: v?.stock_id ?? first?.id ?? null }}
          onSave={save}
          onDelete={v && (async () => finish('Venta borrada')(await run(sb => sb.from('sales').delete().eq('id', v.id))))}
        >
          {f => {
            const rate = Number(f.rate) || settings.usd_rate;
            const amount = Number(f.amount) / (inPesos(f) ? rate : 1);
            const s = data.stock.find(x => x.id === Number(f.stock_id));
            return !f.returned_on && s && <PriceCheck cost={s.cost_usd} price={amount} rate={rate} settings={settings} />;
          }}
        </Form>
      </Dialog>
    );
  }

  if (o.kind === 'movimiento') {
    const c = o.row;
    const people = [...new Set([...settings.partners, ...(c ? [c.person] : [])])];
    const fields: Field[] = [
      { name: 'kind', label: 'Qué es', type: 'select', wide: true, options: [['gasto', 'Gasto: se pagó algo del negocio'], ['aporte', 'Aporte: alguien puso plata'], ['retiro', 'Retiro: alguien sacó plata para sí']] },
      { name: 'detail', label: 'Detalle', required: true, wide: true },
      { name: 'amount', label: 'Monto', type: 'number', required: true },
      { name: 'currency', label: 'En qué moneda', type: 'select', options: CURRENCIES },
      { name: 'rate', label: 'Dólar del día', type: 'number', required: true, show: inPesos },
      { name: 'person', label: 'Quién', type: 'select', required: true, options: [...(c ? [] : [PICK]), ...people] },
      { name: 'moved_on', label: 'Fecha', type: 'date', required: true },
      { name: 'receipt', label: 'Guardé el comprobante en Drive', type: 'check', show: v => v.kind === 'gasto' },
    ];
    return (
      <Dialog title={c ? 'Movimiento' : 'Cargar movimiento'} onClose={close}>
        <Form
          fields={fields}
          initial={{ kind: 'gasto', currency: 'ARS', person: people.find(p => me.toLowerCase().startsWith(p.toLowerCase())) ?? null, moved_on: today(), ...c, rate: c?.rate ?? settings.usd_rate }}
          onSave={async row => finish('Movimiento guardado')(await run(sb => (c ? sb.from('cash_moves').update(row).eq('id', c.id) : sb.from('cash_moves').insert(row as object))))}
          onDelete={c && (async () => finish('Movimiento borrado')(await run(sb => sb.from('cash_moves').delete().eq('id', c.id))))}
        />
      </Dialog>
    );
  }

  if (o.kind === 'contar') {
    const expected = data.summary.expected_usd;
    const total = (v: Values) => Number(v.usd || 0) + Number(v.ars || 0) / settings.usd_rate;
    return (
      <Dialog title="Contar la plata" onClose={close}>
        <p className="mb-4 text-sm text-chrome-300">Sumá lo que hay de verdad entre efectivo, banco y Mercado Pago. Los pesos se pasan a {ars(settings.usd_rate)} por dólar.</p>
        <Form
          fields={[{ name: 'usd', label: 'Dólares', type: 'number' }, { name: 'ars', label: 'Pesos', type: 'number' }]}
          initial={{}}
          onSave={async row => {
            const v = { usd: String(row.usd ?? ''), ars: String(row.ars ?? '') };
            if (!v.usd && !v.ars) return 'Poné cuánto hay en dólares, en pesos o en los dos.';
            return finish('Conteo guardado')(await run(sb => sb.from('cash_counts').insert({ counted_usd: total(v).toFixed(2), expected_usd: expected })));
          }}
        >
          {v => (v.usd !== '' || v.ars !== '') && <CountResult counted={total(v)} expected={expected} />}
        </Form>
      </Dialog>
    );
  }

  if (o.kind === 'ultimo') {
    return (
      <Dialog title="Era el último" onClose={close}>
        <p className="mb-4 text-sm text-chrome-300">No queda otro {o.name}. Si no lo vas a traer por encargo, ocultalo de la web para que nadie lo pida.</p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="btn btn-chrome"
            onClick={async () => {
              const error = await run(sb => sb.from('products').update({ active: false }).eq('id', o.productId));
              close();
              done(error ?? 'Ya no se ve en la web');
            }}
          >
            Ocultarlo de la web
          </button>
          <button type="button" className="btn btn-glass" onClick={close}>Dejarlo publicado</button>
        </div>
      </Dialog>
    );
  }

  return <Calculator settings={settings} close={close} />;
}

export function CountResult({ counted, expected }: { counted: number; expected: number }) {
  const diff = Math.round(counted - expected);
  if (Math.abs(diff) < 1) return <Note tone="ok">Coincide con lo que debería haber ({usd(expected)}).</Note>;
  return (
    <Note tone="warn">
      Debería haber {usd(expected)} y {diff < 0 ? `faltan ${usd(-diff)}` : `sobran ${usd(diff)}`}. {diff < 0 ? 'Suele ser un gasto sin cargar.' : 'Suele ser un aporte o una venta sin cargar.'}
    </Note>
  );
}

function Calculator({ settings, close }: { settings: Settings; close: () => void }) {
  const [v, setV] = useState({ cost: '', price: '' });
  const cost = Number(v.cost);
  const floor = Math.ceil(floorPrice(cost, settings.min_margin));
  const input = (key: 'cost' | 'price', label: string, currency: Currency = 'USD') => (
    <label className="text-sm text-chrome-300">
      {label}
      <input
        type="number" inputMode="decimal" min={0} step="any" value={v[key]} aria-label={`${label} (${currency === 'USD' ? 'dólares' : 'pesos'})`}
        onChange={e => setV(x => ({ ...x, [key]: e.target.value }))}
        className="mt-1.5 w-full rounded-xl bg-white/5 px-3 py-2.5 text-base text-chrome-100 ring-1 ring-white/10 outline-none focus:ring-white/40"
      />
    </label>
  );
  return (
    <Dialog title="Calcular precio" onClose={close}>
      <p className="mb-4 text-sm text-chrome-300">Para mirar antes de comprar un reloj o de aceptar una oferta. No guarda nada.</p>
      <div className="mb-4 grid gap-3 sm:grid-cols-2">
        {input('cost', 'Costo total en dólares')}
        {input('price', 'Precio de venta en dólares')}
      </div>
      <div className="grid gap-2">
        {cost > 0 && <Note>Para ganar al menos {settings.min_margin}%, el precio mínimo es {usd(floor)} ({ars(floor * settings.usd_rate)}).</Note>}
        {cost > 0 && <PriceCheck cost={cost} price={Number(v.price)} rate={settings.usd_rate} settings={settings} web />}
      </div>
    </Dialog>
  );
}
