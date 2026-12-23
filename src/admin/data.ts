import { useCallback, useEffect, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Product } from '../data/catalog';
import { getSupabase, hasBackend } from '../lib/supabase';
import type { Order } from '../store';

/* Datos de gestión (stock, ventas, caja y ajustes). Viven solo en la base y solo los ve un
   administrador: ver supabase/migrations/20261223000000_gestion.sql. */

export type Currency = 'USD' | 'ARS';
export type StockStatus = 'disponible' | 'reservado' | 'en camino' | 'vendido';

export interface Settings {
  usd_rate: number;
  usd_rate_on: string;
  unit_cap_ars: number | null;
  min_margin: number;
  stale_days: number;
  warranty_months: number;
  partners: string[];
}
export interface StockRow {
  id: number; product_id: string; serial: string | null; supplier: string | null; bought_on: string; cost_usd: number;
  arrived_on: string | null; purchase_invoice: boolean; brand_warranty: boolean; reserved_for: string | null; notes: string | null;
  brand: string; line: string; ref: string; price: number; published: boolean; sale_id: number | null; status: StockStatus; days_in_stock: number | null;
}
export interface SaleRow {
  id: number; stock_id: number; order_id: number | null; sold_on: string; customer: string; contact: string | null;
  amount: number; currency: Currency; rate: number | null; method: string; delivered_on: string | null; invoice_no: string | null;
  returned_on: string | null; notes: string | null; amount_usd: number; product_id: string; serial: string | null; cost_usd: number;
  brand: string; line: string; ref: string; profit_usd: number | null; warranty_until: string | null;
}
export interface CashRow {
  id: number; moved_on: string; kind: 'gasto' | 'aporte' | 'retiro'; detail: string; person: string;
  amount: number; currency: Currency; rate: number | null; receipt: boolean; amount_usd: number;
}
export interface Summary {
  stock_usd: number;
  expected_usd: number;
  last_count: { counted_usd: number; expected_usd: number; created_at: string } | null;
  months: { month: string; sold: number; revenue: number; profit: number; expenses: number }[];
  people: { person: string; put_in: number; taken_out: number }[];
}
export type AdminProduct = Product & { active: boolean; sort: number };

export interface AdminData {
  settings: Settings;
  stock: StockRow[];
  sales: SaleRow[];
  cash: CashRow[];
  products: AdminProduct[];
  summary: Summary;
}

type Result = PromiseLike<{ error: { code?: string; message: string } | null }>;
/** Hace un cambio y vuelve a cargar todo. Devuelve el error para mostrar, o null si salió bien. */
export type Run = (change: (sb: SupabaseClient) => Result) => Promise<string | null>;

const explain = (e: { code?: string; message: string }) => {
  if (e.code === '23505') return /sales/.test(e.message) ? 'Ese reloj ya figura vendido.' : 'Ya existe uno igual.';
  if (e.code === '23503') return 'No se puede borrar porque tiene una venta o un pedido cargado.';
  if (e.code === '42P01' || e.code === 'PGRST205' || e.code === 'PGRST202') return 'Falta aplicar la actualización de la base (migración «gestion»).';
  if (e.code === '42501') return 'Tu cuenta no tiene permiso. Volvé a entrar.';
  if (/fetch|network/i.test(e.message)) return 'No pudimos conectarnos. Revisá tu conexión y probá de nuevo.';
  return 'No se pudo guardar. Revisá los datos y probá de nuevo.';
};

/** Lista completa: la API devuelve hasta 1000 filas por pedido. */
async function all<T>(page: (from: number, to: number) => PromiseLike<{ data: unknown }>): Promise<T[]> {
  const rows: T[] = [];
  for (;;) {
    const next = (await page(rows.length, rows.length + 999)).data as T[];
    rows.push(...next);
    if (next.length < 1000) return rows;
  }
}

export function useAdminData(enabled: boolean) {
  const [data, setData] = useState<AdminData | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const sb = await getSupabase();
      const [settings, stock, sales, cash, products, summary] = await Promise.all([
        sb.from('settings').select('*').single().throwOnError(),
        all<StockRow>((a, b) => sb.from('stock_view').select('*').order('id', { ascending: false }).range(a, b).throwOnError()),
        all<SaleRow>((a, b) => sb.from('sales_view').select('*').order('sold_on', { ascending: false }).order('id', { ascending: false }).range(a, b).throwOnError()),
        all<CashRow>((a, b) => sb.from('cash_moves').select('*').order('moved_on', { ascending: false }).order('id', { ascending: false }).range(a, b).throwOnError()),
        sb.from('products').select('*').order('sort').order('id').throwOnError(),
        sb.rpc('admin_summary').throwOnError(),
      ]);
      setData({
        settings: settings.data as Settings,
        stock,
        sales,
        cash,
        products: products.data as AdminProduct[],
        summary: summary.data as Summary,
      });
      setError(null);
    } catch (e) {
      setError(explain(e as { code?: string; message: string }));
    }
  }, []);

  useEffect(() => {
    if (!enabled || !hasBackend) return;
    void load();
    // Son dos cuentas: al volver a la pestaña se trae lo que haya cargado la otra.
    const onShow = () => {
      if (document.visibilityState === 'visible') void load();
    };
    document.addEventListener('visibilitychange', onShow);
    return () => document.removeEventListener('visibilitychange', onShow);
  }, [enabled, load]);

  const run: Run = useCallback(async change => {
    try {
      const { error: e } = await change(await getSupabase());
      if (e) return explain(e);
    } catch (e) {
      return explain(e as Error);
    }
    await load();
    return null;
  }, [load]);

  return { data, error, load, run };
}

/** Relojes de un pedido que todavía no tienen su venta cargada. */
export function unsold(o: Order, data: AdminData) {
  const left = [...o.items];
  for (const v of data.sales) {
    const i = v.order_id === o.id && !v.returned_on ? left.indexOf(v.product_id) : -1;
    if (i >= 0) left.splice(i, 1);
  }
  return left;
}

/* ───────────── Formato ───────────── */

const es = (n: number) => Math.round(n).toLocaleString('es-AR');
export const ars = (n: number) => `$ ${es(n)}`;
export const usd = (n: number) => `${Math.round(n) < 0 ? '−' : ''}US$ ${es(Math.abs(n))}`;
export const money = (n: number, c: Currency) => (c === 'USD' ? usd(n) : ars(n));
export const pct = (n: number) => `${Math.round(n * 100)}%`;
export const day = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/');
export const today = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Argentina/Buenos_Aires' });
export const daysSince = (iso: string) => Math.round((Date.parse(today()) - Date.parse(iso.slice(0, 10))) / 864e5);
export const code = (id: number) => `R${id}`;

/** Precio más bajo que deja la ganancia mínima (en % de lo cobrado). */
export const floorPrice = (cost: number, minMargin: number) => cost / (1 - minMargin / 100);

/** Archivo para Excel o Google Sheets (separado por punto y coma, con coma decimal). */
export function downloadCsv(name: string, rows: object[]) {
  const cell = (v: unknown) => {
    if (v === null || v === undefined) return '';
    if (typeof v === 'boolean') return v ? 'Sí' : 'No';
    if (typeof v === 'number') return String(v).replace('.', ',');
    // El apóstrofo evita que la planilla tome como fórmula un texto que empieza con =, +, - o @.
    return `"${String(v).replace(/^[=+\-@]/, "'$&").replaceAll('"', '""')}"`;
  };
  const keys = Object.keys(rows[0] ?? {}) as never[];
  const text = [keys.join(';'), ...rows.map(r => keys.map(k => cell(r[k])).join(';'))].join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff', text], { type: 'text/csv' }));
  a.download = `${name}-${today()}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}
