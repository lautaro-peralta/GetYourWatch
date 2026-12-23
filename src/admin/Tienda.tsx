import { useState, type FormEvent } from 'react';
import { ImageUp, Plus, Star } from 'lucide-react';
import { Link } from 'react-router-dom';
import { tierFor } from '../data/catalog';
import { getSupabase } from '../lib/supabase';
import { useStore, type OrderStatus } from '../store';
import { ars, unsold, usd, type AdminData, type AdminProduct, type Run } from './data';
import type { Open } from './Gestion';
import { Card, Chip, Dialog, Empty, Form, Item, List, Note, type Field, type Row } from './ui';

/* Lo que se maneja de la web: pedidos, catálogo, cupones y clientes. */

const STATUSES: OrderStatus[] = ['pendiente', 'pagado', 'entregado', 'cancelado'];
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

export function Pedidos({ data, open }: { data: AdminData | null; open: (o: Open) => void }) {
  const s = useStore();
  const products = data?.products ?? s.products;
  const find = (id: string) => products.find(p => p.id === id);
  return (
    <Card title="Pedidos de la web">
      {s.orders.length === 0 ? (
        <Empty>Todavía no hay pedidos. Aparecen acá cuando alguien cierra la compra por WhatsApp.</Empty>
      ) : (
        <List>
          {s.orders.map(o => {
            const listed = o.items.reduce((a, id) => a + (find(id)?.price ?? 0), 0);
            return (
              <Item
                key={o.id}
                title={<><span className="font-mono text-chrome-400">#{o.id}</span> {usd(o.total)}{o.source && <span className="text-chrome-400"> · {o.source}</span>}</>}
                detail={`${new Date(o.createdAt).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' })} · ${o.customer ?? 'Sin cuenta'} · ${o.items.map(id => find(id)?.ref ?? id).join(', ')}`}
              >
                {data && o.status !== 'cancelado' && unsold(o, data).map((id, i) => (
                  <button
                    key={`${id}-${i}`}
                    type="button"
                    className="btn btn-sm btn-glass"
                    // Con varios relojes, el descuento del pedido se reparte según el precio de cada uno.
                    onClick={() => open({
                      kind: 'venta', orderId: o.id, productId: id, customer: o.customer?.split(' · ')[0],
                      amount: Math.round(o.items.length === 1 || !listed ? o.total : (o.total * (find(id)?.price ?? 0)) / listed),
                    })}
                  >
                    Cargar venta{o.items.length > 1 && ` ${find(id)?.ref ?? id}`}
                  </button>
                ))}
                <select
                  value={o.status}
                  onChange={e => s.setOrderStatus(o.id, e.target.value as OrderStatus)}
                  aria-label={`Estado del pedido ${o.id}`}
                  className="rounded-full bg-white/5 px-3 py-2 text-xs text-chrome-100 ring-1 ring-white/10 outline-none focus:ring-white/40"
                >
                  {STATUSES.map(st => <option key={st} value={st} className="bg-carbon-950">{cap(st)}</option>)}
                </select>
              </Item>
            );
          })}
        </List>
      )}
      <p className="mt-3 text-xs text-chrome-400">Al cargar la venta, el pedido pasa solo a pagado o entregado. Los pagados y entregados cuentan como compra del cliente (por ejemplo, para WELCOME10).</p>
    </Card>
  );
}

/* ───────────── Catálogo ───────────── */

const toLines = (rows: [string, string][]) => rows.map(([k, v]) => `${k}: ${v}`).join('\n');
const fromLines = (text: unknown) =>
  String(text ?? '').split('\n').map(l => l.trim()).filter(Boolean).map(l => {
    const i = l.indexOf(':');
    return i > 0 ? [l.slice(0, i).trim(), l.slice(i + 1).trim()] : null;
  });
const slug = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export function Catalogo({ data, run, reload }: { data: AdminData | null; run: Run; reload: () => void }) {
  const s = useStore();
  const [editing, setEditing] = useState<AdminProduct | 'nuevo' | null>(null);
  const products: AdminProduct[] = data?.products ?? s.products.map((p, sort) => ({ ...p, active: true, sort }));
  const stock = (id: string) => data?.stock.filter(r => r.product_id === id && r.status !== 'vendido').length ?? 0;
  const publish = async (p: AdminProduct) => {
    const error = await run(sb => sb.from('products').update({ active: !p.active }).eq('id', p.id));
    s.notify(error ?? (p.active ? 'Ya no se ve en la web' : 'Publicado en la web'));
    reload();
  };
  return (
    <Card
      title="Catálogo de la web"
      action={data && <button type="button" onClick={() => setEditing('nuevo')} className="btn btn-sm btn-chrome"><Plus className="h-4 w-4" />Cargar modelo</button>}
    >
      <p className="mb-2 text-sm text-chrome-400">Lo que cambies acá se ve en la web en el momento. La estrella lo pone en la portada, que muestra los primeros tres.</p>
      <List>
        {products.map(p => {
          const on = s.featuredIds.includes(p.id);
          const pesos = data ? p.price * data.settings.usd_rate : 0;
          const over = data?.settings.unit_cap_ars && pesos > data.settings.unit_cap_ars;
          return (
            <Item
              key={p.id}
              label={`Editar ${p.brand} ${p.ref}`}
              onEdit={data ? () => setEditing(p) : undefined}
              title={<>{p.brand} {p.line} <span className="font-mono text-xs text-chrome-400">{p.ref}</span></>}
              detail={data ? `${usd(p.price)} · ${ars(pesos)} · ${stock(p.id)} en stock o en camino${p.photo === 'ilustrativa' ? ' · foto ilustrativa' : ''}` : usd(p.price)}
            >
              {over && <Chip tone="warn">Pasa el tope del Monotributo</Chip>}
              {data && (
                <button type="button" onClick={() => publish(p)} aria-pressed={p.active} className="btn btn-sm btn-glass">
                  {p.active ? 'Ocultar' : 'Publicar'}
                </button>
              )}
              {p.active ? (
                <button type="button" onClick={() => s.toggleFeatured(p.id)} aria-pressed={on} aria-label={`Mostrar ${p.ref} en la portada`} className="grid h-9 w-9 place-items-center rounded-full bg-white/5 transition hover:bg-white/10">
                  <Star className={`h-4 w-4 ${on ? 'fill-chrome-100 text-chrome-100' : 'text-chrome-400'}`} />
                </button>
              ) : <Chip tone="off">Oculto</Chip>}
            </Item>
          );
        })}
      </List>
      {editing && data && (
        <ProductDialog
          product={editing === 'nuevo' ? null : editing}
          products={data.products}
          run={run}
          close={() => setEditing(null)}
          done={msg => {
            s.notify(msg);
            reload();
          }}
        />
      )}
    </Card>
  );
}

function ProductDialog({ product: p, products, run, close, done }: { product: AdminProduct | null; products: AdminProduct[]; run: Run; close: () => void; done: (msg: string) => void }) {
  const [image, setImage] = useState(p?.image ?? '');
  const [photoNote, setPhotoNote] = useState<string | null>(null);
  const fields: Field[] = [
    { name: 'brand', label: 'Marca', required: true, options: [...new Set(products.map(x => x.brand))] },
    { name: 'line', label: 'Modelo', required: true },
    { name: 'ref', label: 'Referencia', required: true, hint: 'El código de la marca, por ejemplo SNE597P1.' },
    { name: 'nickname', label: 'Apodo' },
    { name: 'price', label: 'Precio en dólares', type: 'number', required: true },
    { name: 'movement', label: 'Movimiento', type: 'select', options: ['Automático', 'Solar', 'Cuarzo'] },
    { name: 'style', label: 'Estilo', type: 'select', options: ['Diver', 'Deportivo', 'Cronógrafo', 'Vestir'] },
    { name: 'sort', label: 'Orden en la tienda', type: 'number', hint: 'El número más bajo sale primero.' },
    { name: 'blurb', label: 'Descripción corta', type: 'area' },
    { name: 'specs', label: 'Datos de la tarjeta', type: 'area', hint: 'Uno por renglón, por ejemplo «Agua: 200 m».' },
    { name: 'details', label: 'Ficha completa', type: 'area', hint: 'Uno por renglón, igual que arriba.' },
    { name: 'illustrative', label: 'La foto es ilustrativa', type: 'check', hint: 'Marcalo si no es el mismo modelo.' },
    { name: 'active', label: 'Publicado en la web', type: 'check' },
  ];
  const upload = async (file: File | undefined) => {
    if (!file) return;
    setPhotoNote('Subiendo la foto…');
    try {
      const path = `${slug(p?.id ?? file.name.replace(/\.\w+$/, ''))}-${Date.now()}.webp`;
      const bucket = (await getSupabase()).storage.from('relojes');
      const { error } = await bucket.upload(path, await shrink(file), { contentType: 'image/webp', cacheControl: '31536000' });
      if (error) throw error;
      setImage(bucket.getPublicUrl(path).data.publicUrl);
      setPhotoNote('Foto lista. Se guarda con el resto.');
    } catch {
      setPhotoNote('No se pudo subir la foto. Probá con un JPG o PNG.');
    }
  };
  const save = async (row: Row) => {
    const { illustrative, specs, details, ...rest } = row;
    const [a, b] = [fromLines(specs), fromLines(details)];
    if ([...a, ...b].includes(null)) return 'En los datos y la ficha, cada renglón va como «Nombre: valor».';
    const values = {
      ...rest, image, specs: a, details: b, blurb: rest.blurb ?? '', sort: rest.sort ?? products.length + 1, photo: illustrative ? 'ilustrativa' : 'real',
    };
    const error = await run(sb => (p
      ? sb.from('products').update(values).eq('id', p.id)
      : sb.from('products').insert({ ...values, id: slug(`${rest.brand} ${rest.ref}`) })));
    if (error) return error;
    close();
    done('Catálogo guardado');
    return null;
  };
  return (
    <Dialog title={p ? `${p.brand} ${p.ref}` : 'Cargar modelo'} onClose={close}>
      <div className="mb-5 flex items-center gap-4">
        <div className="h-24 w-20 shrink-0 overflow-hidden rounded-xl bg-black ring-1 ring-white/10">
          {image && <img src={image} alt="" className="h-full w-full object-cover" />}
        </div>
        <div className="grid justify-items-start gap-2">
          <label className="btn btn-sm btn-glass cursor-pointer focus-within:ring-2 focus-within:ring-white/60">
            <ImageUp className="h-4 w-4" />{image ? 'Cambiar foto' : 'Subir foto'}
            <input type="file" accept="image/*" className="sr-only" onChange={e => void upload(e.target.files?.[0])} />
          </label>
          <p role="status" className="text-xs text-chrome-400">{photoNote ?? 'Mejor vertical y con fondo oscuro, como las demás.'}</p>
          {p?.active && <Link to={`/reloj/${p.id}`} className="text-xs text-chrome-300 underline underline-offset-4">Ver en la web</Link>}
        </div>
      </div>
      <Form
        fields={fields}
        initial={p
          ? { ...p, nickname: p.nickname ?? null, specs: toLines(p.specs), details: toLines(p.details), illustrative: p.photo === 'ilustrativa' }
          : { movement: 'Automático', style: 'Deportivo', active: true }}
        onSave={save}
        onDelete={p ? async () => {
          const error = await run(sb => sb.from('products').delete().eq('id', p.id));
          if (error) return `${error} Podés ocultarlo de la web.`;
          close();
          done('Modelo borrado');
          return null;
        } : undefined}
      />
    </Dialog>
  );
}

/** Achica la foto a 1000 px de ancho y la pasa a WebP, para que la web siga rápida. */
async function shrink(file: File): Promise<Blob> {
  const img = await createImageBitmap(file);
  const k = Math.min(1, 1000 / img.width);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(img.width * k);
  canvas.height = Math.round(img.height * k);
  canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
  return new Promise((ok, no) => canvas.toBlob(b => (b?.type === 'image/webp' ? ok(b) : no(new Error('webp'))), 'image/webp', 0.86));
}

/* ───────────── Cupones y clientes ───────────── */

export function Cupones() {
  const s = useStore();
  const [error, setError] = useState<string | null>(null);
  const add = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const err = await s.addPromo({ code: String(f.get('code')), percent: Number(f.get('percent')), firstPurchaseOnly: f.get('first') === 'on', active: true });
    setError(err);
    if (!err) {
      form.reset();
      s.notify('Cupón creado');
    }
  };
  return (
    <Card title="Cupones">
      <form onSubmit={add} className="flex flex-wrap gap-2">
        <input name="code" placeholder="CODIGO" aria-label="Código" required className="w-32 flex-1 rounded-full bg-white/5 px-4 py-2 uppercase ring-1 ring-white/10 outline-none focus:ring-white/40" />
        <input name="percent" type="number" min={1} max={50} placeholder="%" aria-label="Porcentaje" required className="w-20 rounded-full bg-white/5 px-4 py-2 ring-1 ring-white/10 outline-none focus:ring-white/40" />
        <label className="flex items-center gap-2 px-2 text-sm text-chrome-400">
          <input name="first" type="checkbox" defaultChecked /> Solo 1ª compra
        </label>
        <button className="btn btn-chrome">Crear</button>
      </form>
      {error && <p role="alert" className="mt-2 text-sm text-red-300">{error}</p>}
      <List>
        {s.promos.map(p => (
          <Item key={p.code} title={<span className="font-mono">{p.code}</span>} detail={`${p.percent}%${p.firstPurchaseOnly ? ' · solo primera compra' : ''}`}>
            <Chip tone={p.active ? 'ok' : 'off'}>{p.active ? 'Activo' : 'Pausado'}</Chip>
            <button type="button" onClick={() => s.togglePromo(p.code)} className="btn btn-sm btn-glass">{p.active ? 'Pausar' : 'Activar'}</button>
          </Item>
        ))}
      </List>
    </Card>
  );
}

export function Clientes() {
  const s = useStore();
  return (
    <Card title="Clientes con cuenta">
      <Note>El nivel y su descuento salen de las compras. Los pedidos que hizo con su cuenta se cuentan solos al quedar pagados o entregados. Acá sumá únicamente las compras que hizo sin pedido en la web.</Note>
      <List>
        {s.customers.map(u => (
          <Item key={u.id} title={<>{u.name}{u.admin && <span className="text-chrome-400"> · admin</span>}</>} detail={`${u.email} · ${tierFor(u.purchases).name} · ${u.purchases} ${u.purchases === 1 ? 'compra' : 'compras'}`}>
            <Extra key={u.extraPurchases} value={u.extraPurchases} name={u.name} onSave={n => s.setExtraPurchases(u.id, n)} />
          </Item>
        ))}
      </List>
    </Card>
  );
}

/** Se guarda al salir del campo, no con cada tecla. */
function Extra({ value, name, onSave }: { value: number; name: string; onSave: (n: number) => void }) {
  const [text, setText] = useState(String(value));
  const save = () => {
    if (text === '' || Number(text) === value) setText(String(value));
    else onSave(Number(text));
  };
  return (
    <label className="flex items-center gap-2 text-xs text-chrome-400">
      Por fuera de la web
      <input
        type="number"
        min={0}
        value={text}
        aria-label={`Compras de ${name} por fuera de la web`}
        onChange={e => setText(e.target.value)}
        onBlur={save}
        onKeyDown={e => e.key === 'Enter' && e.currentTarget.blur()}
        className="w-20 rounded-full bg-white/5 px-3 py-1.5 text-chrome-100 ring-1 ring-white/10 outline-none focus:ring-white/40"
      />
    </label>
  );
}
