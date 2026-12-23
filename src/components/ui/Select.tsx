import { Check, ChevronDown } from 'lucide-react';
import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type RefObject } from 'react';
import { useOverlay } from '../../lib/overlay';
import SlideList from './SlideList';

export type Option = readonly [value: string, text: string];
const GAP = 6;
const EDGE = 8;
const OUT_MS = 130; // igual que .pop[data-out] en index.css

/* Desplegable propio: el del sistema no se puede animar y deja mover la página detrás. La lista es un
   <dialog> modal, así queda por encima de todo (también de otro diálogo) y aísla el fondo. */
export default function Select({ id, value, options, onChange, label, describedBy, className = '' }: {
  id?: string;
  value: string;
  options: readonly Option[];
  onChange: (v: string) => void;
  label: string;
  describedBy?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const current = options.find(([v]) => v === value);
  return (
    <>
      <button
        ref={button}
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${label}: ${current?.[1] ?? 'sin elegir'}`}
        aria-describedby={describedBy}
        onClick={() => setOpen(true)}
        onKeyDown={e => {
          if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
          e.preventDefault();
          setOpen(true);
        }}
        className={`flex items-center justify-between gap-2 text-left outline-none transition focus-visible:ring-white/40 aria-expanded:ring-white/40 ${className}`}
      >
        <span className="min-w-0 truncate">{current?.[1] ?? value}</span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-chrome-400 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
      {open && <Popup anchor={button} value={value} options={options} label={label} onChange={onChange} done={() => setOpen(false)} />}
    </>
  );
}

function Popup({ anchor, value, options, label, onChange, done }: {
  anchor: RefObject<HTMLButtonElement | null>; value: string; options: readonly Option[]; label: string; onChange: (v: string) => void; done: () => void;
}) {
  const id = useId();
  const box = useRef<HTMLDialogElement>(null);
  const [active, setActive] = useState(() => Math.max(0, options.findIndex(([v]) => v === value)));
  const typed = useRef({ text: '', at: 0 });
  const leaving = useRef(0);
  useOverlay(true, 'dialog');

  useLayoutEffect(() => {
    const d = box.current!;
    const place = () => {
      d.style.cssText = '';
      const r = anchor.current!.getBoundingClientRect();
      const width = Math.min(Math.max(r.width, d.offsetWidth), innerWidth - 2 * EDGE);
      const below = innerHeight - r.bottom - GAP - EDGE;
      const above = r.top - GAP - EDGE;
      const up = d.offsetHeight > below && above > below;
      Object.assign(d.style, {
        width: `${width}px`,
        left: `${Math.min(Math.max(EDGE, r.left), innerWidth - EDGE - width)}px`,
        maxHeight: `${Math.max(120, up ? above : below)}px`,
        ...(up ? { bottom: `${innerHeight - r.top + GAP}px` } : { top: `${r.bottom + GAP}px` }),
        transformOrigin: up ? 'bottom' : 'top',
      });
    };
    d.showModal();
    place();
    d.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' });
    window.addEventListener('resize', place);
    return () => {
      window.removeEventListener('resize', place);
      clearTimeout(leaving.current);
      d.close();
    };
  }, [anchor]);

  // Sigue siendo modal mientras se va: el toque que la cerró no le llega a lo que hay debajo.
  const leave = (pick?: number) => {
    if (leaving.current) return;
    box.current!.dataset.out = '';
    leaving.current = window.setTimeout(() => {
      done();
      if (pick !== undefined && options[pick][0] !== value) onChange(options[pick][0]);
    }, OUT_MS);
  };
  const move = (i: number) => {
    setActive(i);
    document.getElementById(`${id}-${i}`)?.scrollIntoView({ block: 'nearest' });
  };
  const onKeyDown = (e: KeyboardEvent) => {
    const last = options.length - 1;
    const to = { ArrowDown: Math.min(last, active + 1), ArrowUp: active < 0 ? last : Math.max(0, active - 1), Home: 0, End: last }[e.key];
    if (to !== undefined) move(to);
    else if ((e.key === 'Enter' || e.key === ' ') && active >= 0) leave(active);
    else if (e.key === 'Tab') leave();
    else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
      // Escribir salta a la opción que empieza así.
      const t = typed.current;
      t.text = (e.timeStamp - t.at < 700 ? t.text : '') + e.key.toLowerCase();
      t.at = e.timeStamp;
      const i = options.findIndex(([, text]) => text.toLowerCase().startsWith(t.text));
      if (i >= 0) move(i);
    } else return;
    e.preventDefault();
  };

  return (
    <dialog
      ref={box}
      className="pop"
      aria-label={label}
      onCancel={e => {
        e.preventDefault();
        e.stopPropagation(); // que Escape no cierre también el formulario de atrás
        leave();
      }}
      onClose={() => !box.current?.open && done()}
      // Al soltar y no al apoyar: si no, el resto del arrastre ya movería la página.
      onClick={e => e.target === e.currentTarget && leave()}
    >
      <SlideList
        role="listbox"
        tabIndex={0}
        aria-label={label}
        aria-activedescendant={active >= 0 ? `${id}-${active}` : undefined}
        onKeyDown={onKeyDown}
        active={active}
        setActive={setActive}
        onPick={leave}
        className="max-h-[inherit] overflow-y-auto overflow-x-hidden overscroll-contain p-1.5 outline-none"
      >
        {options.map(([v, text], i) => (
          <div
            key={v}
            id={`${id}-${i}`}
            data-i={i}
            data-on={i === active || undefined}
            role="option"
            aria-selected={v === value}
            className="slide-item flex min-h-11 items-center justify-between gap-3 px-3.5 py-2.5 text-sm"
          >
            <span className="min-w-0 [overflow-wrap:anywhere]">{text}</span>
            <Check className={`h-4 w-4 shrink-0 ${v === value ? '' : 'invisible'}`} aria-hidden="true" />
          </div>
        ))}
      </SlideList>
    </dialog>
  );
}
