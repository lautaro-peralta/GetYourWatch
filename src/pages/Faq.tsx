import { useState } from 'react';
import { Plus } from 'lucide-react';
import * as m from 'motion/react-m';
import { AnimatePresence } from 'motion/react';
import { FAQS, WHATSAPP_URL } from '../data/catalog';

export default function Faq() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <section className="mx-auto max-w-3xl px-5 pt-32">
      <p className="text-xs uppercase tracking-[0.25em] text-chrome-500">Preguntas frecuentes</p>
      <h1 className="mt-2 font-display text-4xl sm:text-5xl">Lo que más nos preguntan</h1>

      <div className="mt-10 space-y-2">
        {FAQS.map((f, i) => {
          const isOpen = open === i;
          return (
            <div key={f.q} className="glass rounded-3xl">
              <button
                className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left"
                aria-expanded={isOpen}
                onClick={() => setOpen(isOpen ? null : i)}
              >
                <span className="font-display text-lg">{f.q}</span>
                <Plus className={`h-5 w-5 shrink-0 text-chrome-400 transition-transform duration-300 ${isOpen ? 'rotate-45' : ''}`} />
              </button>
              <AnimatePresence initial={false}>
                {isOpen && (
                  <m.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden"
                  >
                    <p className="px-6 pb-6 leading-relaxed text-chrome-300">{f.a}</p>
                  </m.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>

      <div className="glass mt-10 flex flex-col items-start justify-between gap-4 rounded-3xl p-6 sm:flex-row sm:items-center">
        <div>
          <p className="font-display text-lg">¿Buscás un modelo que no está?</p>
          <p className="text-sm text-chrome-400">Pasanos la referencia y te decimos si lo podemos traer y en cuánto tiempo.</p>
        </div>
        <a href={WHATSAPP_URL} target="_blank" rel="noreferrer" className="btn btn-chrome shrink-0">
          Preguntar
        </a>
      </div>
    </section>
  );
}
