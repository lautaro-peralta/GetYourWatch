import { useRef, type PointerEvent } from 'react';
import * as m from 'motion/react-m';
import { useMotionValue, useSpring, useTransform, type MotionValue } from 'motion/react';
import { avifSet } from '../../lib/images';

const HERO = './img/citizen-nj0150-hero.webp';

/* Tarjeta del hero. En reposo se ve plana, como una foto dentro de su
   recuadro. Al pasar el mouse la tarjeta se inclina y se separa en tres
   capas con paralaje: el fondo se va hacia atrás, el reloj queda en el medio
   y el cartel con el nombre se acerca. Todo queda dentro del recuadro
   (overflow-hidden): nada sobresale. */
const SPRING = { stiffness: 380, damping: 34, mass: 0.6 };

function useLayer(px: MotionValue<number>, py: MotionValue<number>, h: MotionValue<number>, depth: number) {
  const x = useTransform([px, h] as never, ([v, k]: number[]) => v * depth * k);
  const y = useTransform([py, h] as never, ([v, k]: number[]) => v * depth * k);
  return { x, y };
}

export default function HeroWatch3D() {
  const ref = useRef<HTMLDivElement>(null);
  const px = useSpring(useMotionValue(0), SPRING);
  const py = useSpring(useMotionValue(0), SPRING);
  const h = useSpring(0, { stiffness: 320, damping: 32 });

  const rotateY = useTransform(px, v => v * 14);
  const rotateX = useTransform(py, v => v * -10);
  const cardScale = useTransform(h, k => 1 + k * 0.03);

  const bg = useLayer(px, py, h, -18);
  const bgScale = useTransform(h, k => 1 + k * 0.08);
  const watch = useLayer(px, py, h, 14);
  const watchScale = useTransform(h, k => 1 + k * 0.04);
  const label = useLayer(px, py, h, 30);
  const labelY = useTransform([label.y, h] as never, ([y, k]: number[]) => y - k * 8);

  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || !ref.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const r = ref.current.getBoundingClientRect();
    px.set((e.clientX - r.left) / r.width - 0.5);
    py.set((e.clientY - r.top) / r.height - 0.5);
    h.set(1);
  };
  const onLeave = () => {
    px.set(0);
    py.set(0);
    h.set(0);
  };

  return (
    <div ref={ref} onPointerMove={onMove} onPointerLeave={onLeave} className="relative mx-auto h-[460px] w-full [perspective:900px]">
      <m.div
        className="relative h-full w-full overflow-hidden rounded-[28px] shadow-[0_40px_80px_-30px_rgba(0,0,0,0.9)] ring-1 ring-white/10"
        style={{ rotateX, rotateY, scale: cardScale, willChange: 'transform' }}
      >
        {/* 1 · Fondo */}
        <m.div className="absolute -inset-6" style={{ x: bg.x, y: bg.y, scale: bgScale, willChange: 'transform' }}>
          <div className="absolute inset-0 bg-[radial-gradient(60%_55%_at_50%_45%,#2a2a30_0%,#121215_55%,#060608_100%)]" />
        </m.div>

        {/* 2 · Reloj, dentro del recuadro */}
        <m.div
          className="pointer-events-none absolute inset-x-0 -top-1 bottom-12 flex items-center justify-center"
          style={{ x: watch.x, y: watch.y, scale: watchScale, willChange: 'transform' }}
        >
          <picture className="contents">
            <source type="image/avif" srcSet={avifSet(HERO, [256, 512, 751])} sizes="256px" />
            <img
              src={HERO}
              width={751}
              height={1220}
              alt="Citizen Tsuyosa NJ0150-56E, automático de acero con esfera negra"
              className="h-full w-auto select-none"
              draggable={false}
              fetchPriority="high"
            />
          </picture>
        </m.div>

        {/* 3 · Cartel con el nombre */}
        <m.div
          className="glass glass-lit absolute bottom-4 left-4 right-4 flex items-center justify-between rounded-2xl px-4 py-3"
          style={{ x: label.x, y: labelY, willChange: 'transform' }}
        >
          <m.span className="absolute inset-0 -z-10 rounded-[inherit] shadow-[0_22px_40px_-12px_rgba(0,0,0,0.8)]" style={{ opacity: h }} aria-hidden="true" />
          <div>
            <p className="text-[10px] uppercase tracking-[0.2em] text-chrome-400">En vidriera</p>
            <p className="font-display text-chrome-100">Citizen Tsuyosa</p>
          </div>
          <p className="font-mono text-xs text-chrome-400">NJ0150-56E</p>
        </m.div>
      </m.div>
    </div>
  );
}
