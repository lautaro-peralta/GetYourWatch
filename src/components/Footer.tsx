import { Link } from 'react-router-dom';
import MetallicPaint from './reactbits/MetallicPaint';
import { EMAIL, INSTAGRAM_URL, WHATSAPP_URL } from '../data/catalog';
import { useStore } from '../store';

export default function Footer() {
  const { cartOpen, accountOpen } = useStore();
  return (
    <footer className="relative z-10 mt-32 border-t border-white/10">
      <div className="mx-auto h-40 max-w-6xl sm:h-56" aria-hidden="true">
        <MetallicPaint text="GYW" fontFamily="Outfit Variable, sans-serif" fontWeight={600} scale={0.75} speed={0.6} density={2.4} dispersion={0.15} paused={cartOpen || accountOpen} />
      </div>
      <div className="mx-auto grid max-w-6xl gap-8 px-6 pb-12 text-sm text-chrome-400 sm:grid-cols-3">
        <div>
          <p className="font-display text-lg text-chrome-100">GetYourWatch</p>
          <p className="mt-2">Relojes originales. Rosario, Santa Fe.</p>
        </div>
        <nav className="flex flex-col gap-2" aria-label="Pie de página">
          <Link to="/tienda" className="transition-colors duration-300 hover:text-chrome-100">Relojes</Link>
          <Link to="/preguntas" className="transition-colors duration-300 hover:text-chrome-100">Preguntas frecuentes</Link>
        </nav>
        <div className="flex flex-col gap-2">
          <a href={WHATSAPP_URL} target="_blank" rel="noreferrer" className="transition-colors duration-300 hover:text-chrome-100">WhatsApp</a>
          <a href={INSTAGRAM_URL} target="_blank" rel="noreferrer" className="transition-colors duration-300 hover:text-chrome-100">Instagram · @getyourwatch.ros</a>
          <a href={`mailto:${EMAIL}`} className="transition-colors duration-300 hover:text-chrome-100">{EMAIL}</a>
        </div>
      </div>
      {/* pb-28: espacio para el desenfoque fijo de abajo (80 px) y el botón de WhatsApp en el celular */}
      <p className="mx-auto max-w-6xl border-t border-white/10 px-6 pb-28 pt-6 text-center text-xs leading-relaxed text-chrome-300">
        © {new Date().getFullYear()} GetYourWatch. Las marcas mencionadas pertenecen a sus respectivos dueños.
      </p>
    </footer>
  );
}
