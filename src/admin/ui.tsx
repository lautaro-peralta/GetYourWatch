import { Fragment, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { X } from 'lucide-react';
import Select from '../components/ui/Select';
import { useOverlay } from '../lib/overlay';

const INPUT = 'w-full min-w-0 rounded-xl bg-white/5 px-3 py-2.5 text-base text-chrome-100 ring-1 ring-white/10 outline-none transition focus:ring-white/40';

export function Card({ title, action, children, className = '' }: { title?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={`glass rounded-3xl p-5 sm:p-6 ${className}`}>
      {(title || action) && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          {title && <h2 className="font-display text-xl">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </div>
  );
}

export const Empty = ({ children }: { children: ReactNode }) => <p className="py-2 text-sm text-chrome-400">{children}</p>;

const TONES = {
  ok: 'bg-emerald-400/15 text-emerald-200',
  warn: 'bg-amber-400/15 text-amber-200',
  info: 'bg-sky-400/15 text-sky-200',
  bad: 'bg-red-400/15 text-red-200',
  off: 'bg-white/5 text-chrome-400',
};
export type Tone = keyof typeof TONES;
export const Chip = ({ tone, children }: { tone: Tone; children: ReactNode }) => (
  <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-1 text-xs ${TONES[tone]}`}>{children}</span>
);

export const Note = ({ tone = 'off', children }: { tone?: Tone; children: ReactNode }) => (
  <p className={`rounded-xl px-3 py-2.5 text-sm ${TONES[tone]}`}>{children}</p>
);

/** Renglón de una lista: título, detalle y acciones. */
export function Item({ title, detail, children, onEdit, label }: { title: ReactNode; detail: ReactNode; children?: ReactNode; onEdit?: () => void; label?: string }) {
  const body = (
    <>
      <span className="block text-chrome-100">{title}</span>
      <span className="mt-0.5 block text-xs leading-relaxed text-chrome-400">{detail}</span>
    </>
  );
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3 text-sm">
      {onEdit ? (
        <button type="button" onClick={onEdit} aria-label={label} className="min-w-0 flex-1 basis-56 rounded-lg text-left transition hover:opacity-80">
          {body}
        </button>
      ) : (
        <div className="min-w-0 flex-1 basis-56">{body}</div>
      )}
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </li>
  );
}
export const List = ({ children }: { children: ReactNode }) => <ul className="divide-y divide-white/10">{children}</ul>;

/** Filtros con cantidad. */
export function Filters<T extends string>({ value, options, onChange }: { value: T; options: [T, string, number][]; onChange: (v: T) => void }) {
  return (
    <div className="mb-2 flex flex-wrap gap-2">
      {options.map(([v, l, n]) => (
        <button
          key={v}
          type="button"
          aria-pressed={v === value}
          onClick={() => onChange(v)}
          className={`rounded-full px-3 py-1.5 text-xs transition ${v === value ? 'bg-chrome-100 text-carbon-950' : 'bg-white/5 text-chrome-300 hover:bg-white/10'}`}
        >
          {l} · {n}
        </button>
      ))}
    </div>
  );
}

export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useOverlay(true, 'dialog');
  useEffect(() => {
    const d = ref.current;
    d?.showModal();
    return () => d?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={e => {
        e.preventDefault();
        onClose();
      }}
      onClose={() => !ref.current?.open && onClose()}
      className="panel-in m-auto max-h-[92dvh] w-[min(38rem,calc(100vw-1rem))] overflow-y-auto overflow-x-hidden overscroll-contain rounded-3xl bg-carbon-800 p-5 text-chrome-100 ring-1 ring-white/15 backdrop:bg-black/75 sm:p-6"
    >
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="font-display text-2xl">{title}</h2>
        <button type="button" onClick={onClose} aria-label="Cerrar" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/5 text-chrome-300 transition hover:bg-white/10">
          <X className="h-4 w-4" />
        </button>
      </div>
      {children}
    </dialog>
  );
}

export type Values = Record<string, string | boolean>;
export type Row = Record<string, string | number | boolean | null>;
export interface Field {
  name: string;
  label: string;
  type?: 'text' | 'number' | 'date' | 'check' | 'area' | 'select';
  /** Opciones de un select ([valor, texto]) o respuestas rápidas de un texto: se tocan y lo completan. */
  options?: (string | [string, string])[];
  required?: boolean;
  hint?: string;
  wide?: boolean;
  /** Debajo de este campo va lo que se calcula con el formulario; si ninguno lo pide, va al final. */
  preview?: boolean;
  /** Si da false el campo no se ve y se guarda vacío. */
  show?: (v: Values) => boolean;
}

const start = (fields: Field[], initial: Row): Values =>
  Object.fromEntries(fields.map(f => {
    const v = initial[f.name];
    return [f.name, f.type === 'check' ? Boolean(v) : v === null || v === undefined ? '' : String(v)];
  }));

export function Form({ fields, initial, submit = 'Guardar', onSave, onDelete, children }: {
  fields: Field[];
  initial: Row;
  submit?: string;
  onSave: (row: Row) => Promise<string | null>;
  onDelete?: () => Promise<string | null>;
  children?: (v: Values) => ReactNode;
}) {
  const [values, setValues] = useState(() => start(fields, initial));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const visible = fields.filter(f => !f.show || f.show(values));
  const preview = children && <div className="col-span-2 grid gap-2 empty:hidden">{children(values)}</div>;

  const act = async (fn: () => Promise<string | null>) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    setError(await fn());
    setBusy(false);
  };
  const save = (e: FormEvent) => {
    e.preventDefault();
    const row: Row = {};
    for (const f of fields) {
      const v = visible.includes(f) ? values[f.name] : '';
      if (f.type === 'check') row[f.name] = Boolean(v);
      else if (f.type === 'number') row[f.name] = v === '' ? null : Number(v);
      else row[f.name] = String(v).trim() || null;
    }
    const missing = visible.find(f => f.required && row[f.name] === null);
    if (missing) return setError(`Falta completar «${missing.label}».`);
    void act(() => onSave(row));
  };

  return (
    <form onSubmit={save} className="grid grid-cols-2 gap-x-3 gap-y-4">
      {visible.map(f => {
        const common = {
          id: `f-${f.name}`,
          name: f.name,
          required: f.required,
          'aria-describedby': f.hint ? `h-${f.name}` : undefined,
          value: String(values[f.name]),
          onChange: (e: { target: { value: string } }) => setValues(v => ({ ...v, [f.name]: e.target.value })),
        };
        const hint = f.hint && <span id={`h-${f.name}`} className="mt-1 block text-xs text-chrome-400">{f.hint}</span>;
        if (f.type === 'check') {
          return (
            <label key={f.name} className="col-span-2 flex items-start gap-3 text-sm text-chrome-200">
              <input
                type="checkbox"
                name={f.name}
                checked={Boolean(values[f.name])}
                onChange={e => setValues(v => ({ ...v, [f.name]: e.target.checked }))}
                className="mt-0.5 h-5 w-5 shrink-0 accent-chrome-100"
              />
              <span>{f.label}{hint}</span>
            </label>
          );
        }
        return (
          <Fragment key={f.name}>
          <div className={f.wide || f.type === 'area' ? 'col-span-2' : 'col-span-2 min-w-0 sm:col-span-1'}>
            <label htmlFor={common.id} className="mb-1.5 block text-sm text-chrome-300">
              {f.label}{!f.required && f.type !== 'select' && <span className="text-chrome-500"> (opcional)</span>}
            </label>
            {f.type === 'select' ? (
              <Select
                id={common.id}
                label={f.label}
                value={common.value}
                options={(f.options ?? []).map(o => (typeof o === 'string' ? [o, o] : o))}
                onChange={v => setValues(old => ({ ...old, [f.name]: v }))}
                describedBy={common['aria-describedby']}
                className={INPUT}
              />
            ) : f.type === 'area' ? (
              <textarea {...common} rows={f.name === 'notes' ? 2 : 4} className={INPUT} />
            ) : (
              <>
                <input
                  {...common}
                  type={f.type ?? 'text'}
                  {...(f.type === 'number' ? { step: 'any', min: 0, inputMode: 'decimal' as const } : {})}
                  autoComplete="off"
                  className={INPUT}
                />
                {f.options && f.options.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {f.options.slice(0, 6).map(o => String(o)).map(o => (
                      <button
                        key={o}
                        type="button"
                        aria-pressed={values[f.name] === o}
                        onClick={() => setValues(v => ({ ...v, [f.name]: o }))}
                        className={`rounded-full px-3 py-1.5 text-xs transition duration-200 active:scale-95 ${values[f.name] === o ? 'bg-chrome-100 text-carbon-950' : 'bg-white/5 text-chrome-300 hover:bg-white/10'}`}
                      >
                        {o}
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}
            {hint}
          </div>
          {f.preview && preview}
          </Fragment>
        );
      })}
      {!visible.some(f => f.preview) && preview}
      {error && <p role="alert" className="col-span-2 text-sm text-red-300">{error}</p>}
      <div className="col-span-2 flex flex-wrap items-center justify-between gap-3 pt-1">
        <button disabled={busy} className="btn btn-chrome">{busy ? 'Guardando…' : submit}</button>
        {onDelete && (asking ? (
          <span className="flex items-center gap-2 text-sm text-chrome-300">
            ¿Seguro?
            <button type="button" disabled={busy} onClick={() => act(onDelete)} className="btn btn-sm btn-glass text-red-200">Sí, borrar</button>
            <button type="button" onClick={() => setAsking(false)} className="btn btn-sm btn-glass">No</button>
          </span>
        ) : (
          <button type="button" onClick={() => setAsking(true)} className="text-sm text-chrome-400 underline-offset-4 hover:text-red-200 hover:underline">Borrar</button>
        ))}
      </div>
    </form>
  );
}
