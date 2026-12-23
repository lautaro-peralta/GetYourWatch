import { Link } from 'react-router-dom';
import { MetallicPaint } from './effects';
import Deferred from './ui/Deferred';
import { EMAIL, INSTAGRAM_URL, LINCE_URL, WHATSAPP_URL } from '../data/catalog';
import { useStore } from '../store';
import { InstagramIcon, MailIcon, WhatsAppIcon } from './ui/SocialIcons';

export default function Footer() {
  const { cartOpen, accountOpen } = useStore();
  return (
    <footer className="relative z-10 mt-32 border-t border-white/10">
      <div className="mx-auto h-40 max-w-6xl sm:h-56" aria-hidden="true">
        <Deferred near><MetallicPaint text="GYW" fontFamily="Outfit Variable, sans-serif" fontWeight={600} scale={0.75} speed={0.6} density={2.4} dispersion={0.15} paused={cartOpen || accountOpen} /></Deferred>
      </div>
      <div className="mx-auto grid max-w-6xl items-center gap-8 px-6 pb-12 text-center text-sm text-chrome-400 sm:grid-cols-3 sm:text-left">
        <div>
          <p className="font-display text-lg text-chrome-100">GetYourWatch</p>
          <p className="mt-2">Relojes originales. Rosario, Santa Fe.</p>
        </div>
        <nav className="flex items-center justify-center gap-8" aria-label="Pie de página">
          <Link to="/tienda" className="transition-colors duration-300 hover:text-chrome-100">Tienda</Link>
          <Link to="/preguntas" className="transition-colors duration-300 hover:text-chrome-100">Preguntas frecuentes</Link>
        </nav>
        <div className="flex items-center justify-center gap-3 sm:justify-end">
          {[
            { href: WHATSAPP_URL, label: 'WhatsApp', Icon: WhatsAppIcon, ext: true },
            { href: INSTAGRAM_URL, label: 'Instagram @getyourwatch.ros', Icon: InstagramIcon, ext: true },
            { href: `mailto:${EMAIL}`, label: `Mail: ${EMAIL}`, Icon: MailIcon, ext: false },
          ].map(({ href, label, Icon, ext }) => (
            <a
              key={label}
              href={href}
              {...(ext ? { target: '_blank', rel: 'noreferrer' } : {})}
              aria-label={label}
              title={label}
              className="grid h-11 w-11 place-items-center rounded-full bg-white/5 text-chrome-300 ring-1 ring-white/10 transition duration-300 hover:-translate-y-0.5 hover:bg-white/10 hover:text-white hover:ring-white/40"
            >
              <Icon />
            </a>
          ))}
        </div>
      </div>
      {/* pb-28: espacio para el desenfoque fijo de abajo (80 px) y el botón de WhatsApp en el celular */}
      <p suppressHydrationWarning className="mx-auto max-w-6xl border-t border-white/10 px-6 pb-28 pt-6 text-center text-xs leading-relaxed text-chrome-300">
        © {new Date().getFullYear()} GetYourWatch. Las marcas mencionadas pertenecen a sus respectivos dueños.
        <span className="mt-3 block text-[10px] font-semibold uppercase tracking-[0.3em] text-chrome-500">
          Powered by{' '}
          <a href={LINCE_URL} target="_blank" rel="noreferrer" className="text-chrome underline decoration-white/0 underline-offset-4 transition-[color,text-decoration-color] duration-300 hover:text-white hover:decoration-white/60">
            Lince-Automate
          </a>
        </span>
      </p>
    </footer>
  );
}
