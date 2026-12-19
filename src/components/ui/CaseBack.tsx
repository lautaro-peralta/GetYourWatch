import type { Product } from '../../data/catalog';

// Fondo de caja grabado: en un reloj real, la tapa trasera lleva grabados
// referencia, material y hermeticidad. Acá mostramos ahí las especificaciones.
export default function CaseBack({ p }: { p: Product }) {
  const water = p.specs.find(([k]) => k === 'Agua')?.[1] ?? p.details.find(([k]) => k === 'Hermeticidad')?.[1];
  const meters = water?.match(/\d+/)?.[0];
  const ring = `${p.brand.toUpperCase()} · ${p.ref} · STAINLESS STEEL${meters ? ` · WATER RESIST ${meters} M` : ''} · ${p.movement.toUpperCase()} · `;
  const id = `ring-${p.id}`;
  return (
    <div className="grid h-full w-full place-items-center bg-[radial-gradient(circle_at_50%_45%,#18181c,#050507_70%)] p-[7%]">
      <div className="caseback relative aspect-square w-full rounded-full shadow-[inset_0_0_0_6px_rgba(0,0,0,0.35),inset_0_2px_6px_rgba(255,255,255,0.6),0_20px_40px_-10px_rgba(0,0,0,0.8)]">
        <svg viewBox="0 0 200 200" className="absolute inset-0 h-full w-full" aria-hidden="true">
          <defs>
            <path id={id} d="M100,100 m-80,0 a80,80 0 1,1 160,0 a80,80 0 1,1 -160,0" />
          </defs>
          {Array.from({ length: 6 }, (_, i) => (
            <rect key={i} x="96" y="3" width="8" height="9" rx="1.5" fill="#3f3f46" transform={`rotate(${i * 60} 100 100)`} />
          ))}
          <circle cx="100" cy="100" r="70" fill="none" stroke="rgba(0,0,0,0.25)" strokeWidth="0.8" />
          <text fontSize="7.2" letterSpacing="1.6" fill="#3f3f46" fontFamily="var(--font-mono)">
            <textPath href={`#${id}`} textLength="495">{ring}</textPath>
          </text>
        </svg>
        <dl className="absolute inset-[22%] flex flex-col items-center justify-center gap-[6%] text-center [text-shadow:0_1px_0_rgba(255,255,255,0.55)]">
          {p.specs.map(([k, v]) => (
            <div key={k} className="leading-tight">
              <dt className="font-mono text-[10px] uppercase tracking-[0.16em] text-zinc-700">{k}</dt>
              <dd className="font-display text-[14px] font-semibold text-zinc-900">{v}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
