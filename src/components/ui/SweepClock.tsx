import { useEffect, useRef, useState } from 'react';

// Reloj analógico con hora de Rosario. Modo "cuarzo": el segundero salta 1 vez por segundo.
// Modo "automático": 6 pasos por segundo (21.600 alternancias/h, como el Seiko 4R o el Citizen 8210),
// que al ojo se ve como un barrido continuo.
type Mode = 'cuarzo' | 'automatico';

const TZ = 'America/Argentina/Cordoba'; // zona IANA de Santa Fe (UTC-3)

function rosarioParts(d: Date) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: TZ,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(d);
  const get = (t: string) => Number(parts.find(p => p.type === t)?.value ?? 0);
  return { h: get('hour') % 12, m: get('minute'), s: get('second'), ms: d.getMilliseconds() };
}

export default function SweepClock({ size = 220, initial = 'automatico' }: { size?: number; initial?: Mode }) {
  const [mode, setMode] = useState<Mode>(initial);
  const secRef = useRef<SVGGElement>(null);
  const minRef = useRef<SVGGElement>(null);
  const hourRef = useRef<SVGGElement>(null);
  const [digital, setDigital] = useState('--:--');

  useEffect(() => {
    let raf = 0;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const tick = () => {
      const { h, m, s, ms } = rosarioParts(new Date());
      const beats = mode === 'cuarzo' || reduce ? 1 : 6;
      const frac = Math.floor((ms / 1000) * beats) / beats;
      const sec = s + frac;
      secRef.current?.setAttribute('transform', `rotate(${sec * 6} 100 100)`);
      minRef.current?.setAttribute('transform', `rotate(${(m + sec / 60) * 6} 100 100)`);
      hourRef.current?.setAttribute('transform', `rotate(${(h + m / 60) * 30} 100 100)`);
      setDigital(`${String(h === 0 ? 12 : h).padStart(2, '0')}:${String(m).padStart(2, '0')}`);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [mode]);

  return (
    <div className="flex flex-col items-center gap-4">
      <svg viewBox="0 0 200 200" width={size} height={size} role="img" aria-label={`Hora en Rosario ${digital}`}>
        <defs>
          <radialGradient id="dial" cx="50%" cy="40%" r="65%">
            <stop offset="0%" stopColor="#1d1d23" />
            <stop offset="100%" stopColor="#060608" />
          </radialGradient>
          <linearGradient id="bezel" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#fafafa" />
            <stop offset="35%" stopColor="#8a8a94" />
            <stop offset="55%" stopColor="#e4e4e7" />
            <stop offset="100%" stopColor="#52525b" />
          </linearGradient>
        </defs>
        <circle cx="100" cy="100" r="98" fill="url(#bezel)" />
        <circle cx="100" cy="100" r="90" fill="url(#dial)" />
        {Array.from({ length: 60 }, (_, i) => (
          <line
            key={i}
            x1="100"
            y1={i % 5 === 0 ? 14 : 16}
            x2="100"
            y2={i % 5 === 0 ? 26 : 20}
            stroke={i % 5 === 0 ? '#e4e4e7' : '#52525b'}
            strokeWidth={i % 5 === 0 ? 3 : 1}
            transform={`rotate(${i * 6} 100 100)`}
          />
        ))}
        <text x="100" y="62" textAnchor="middle" fill="#a1a1aa" fontSize="8" letterSpacing="3" fontFamily="var(--font-display)">
          GYW
        </text>
        <text x="100" y="146" textAnchor="middle" fill="#71717a" fontSize="6" letterSpacing="2" fontFamily="var(--font-mono)">
          {mode === 'cuarzo' ? 'QUARTZ' : 'AUTOMATIC'}
        </text>
        <g ref={hourRef}>
          <rect x="96.5" y="52" width="7" height="52" rx="2" fill="#e4e4e7" />
          <rect x="98" y="56" width="4" height="30" rx="1" fill="#c9f2d9" opacity="0.85" />
        </g>
        <g ref={minRef}>
          <rect x="97.5" y="28" width="5" height="76" rx="2" fill="#f4f4f5" />
          <rect x="98.6" y="32" width="2.8" height="50" rx="1" fill="#c9f2d9" opacity="0.85" />
        </g>
        <g ref={secRef}>
          <rect x="99.3" y="22" width="1.4" height="98" fill="#d4d4d8" />
          <circle cx="100" cy="40" r="3.4" fill="none" stroke="#d4d4d8" strokeWidth="1.2" />
        </g>
        <circle cx="100" cy="100" r="4" fill="#e4e4e7" />
      </svg>

      <div className="glass flex rounded-full p-1 text-xs" role="radiogroup" aria-label="Tipo de movimiento">
        {(['cuarzo', 'automatico'] as Mode[]).map(m => (
          <button
            key={m}
            role="radio"
            aria-checked={mode === m}
            onClick={() => setMode(m)}
            className={`rounded-full px-3.5 py-1.5 transition-colors ${
              mode === m ? 'bg-chrome-100 text-carbon-950' : 'text-chrome-400 hover:text-chrome-100'
            }`}
          >
            {m === 'cuarzo' ? 'Cuarzo' : 'Automático'}
          </button>
        ))}
      </div>
    </div>
  );
}
