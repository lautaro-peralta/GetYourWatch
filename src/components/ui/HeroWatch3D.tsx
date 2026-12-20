import { useRef, useState, type PointerEvent } from 'react';
import { motion, useMotionValue, useSpring, useTransform, type MotionValue } from 'motion/react';

/* Tarjeta del hero. En reposo se ve plana, como una foto dentro de su
   recuadro. Al pasar el mouse la tarjeta se inclina y se separa en tres
   capas con paralaje: el fondo se va hacia atrás, el reloj queda en el medio
   y el cartel con el nombre se acerca. Todo queda dentro del recuadro
   (overflow-hidden): nada sobresale. */
const SPRING = { stiffness: 150, damping: 20, mass: 0.6 };

function useLayer(px: MotionValue<number>, py: MotionValue<number>, h: MotionValue<number>, depth: number) {
  const x = useTransform([px, h] as never, ([v, k]: number[]) => v * depth * k);
  const y = useTransform([py, h] as never, ([v, k]: number[]) => v * depth * k);
  return { x, y };
}

export default function HeroWatch3D() {
  const ref = useRef<HTMLDivElement>(null);
  const [reduce] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const px = useSpring(useMotionValue(0), SPRING);
  const py = useSpring(useMotionValue(0), SPRING);
  const h = useSpring(0, { stiffness: 120, damping: 20 });

  const rotateY = useTransform(px, v => v * 14);
  const rotateX = useTransform(py, v => v * -10);
  const cardScale = useTransform(h, k => 1 + k * 0.03);

  const bg = useLayer(px, py, h, -18);
  const bgScale = useTransform(h, k => 1 + k * 0.08);
  const watch = useLayer(px, py, h, 14);
  const watchScale = useTransform(h, k => 1 + k * 0.04);
  const shadow = useTransform(h, k => `drop-shadow(0 ${10 + k * 24}px ${14 + k * 20}px rgba(0,0,0,${0.5 + k * 0.25}))`);
  const label = useLayer(px, py, h, 30);
  const labelY = useTransform([label.y, h] as never, ([y, k]: number[]) => y - k * 8);
  const labelShadow = useTransform(h, k => `0 ${k * 22}px ${k * 40}px -12px rgba(0,0,0,${k * 0.8})`);
  const glare = useTransform(
    [px, py, h] as never,
    ([x, y, k]: number[]) => `radial-gradient(45% 40% at ${50 + x * 80}% ${40 + y * 80}%, rgba(255,255,255,${0.12 * k}), transparent 70%)`
  );

  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (reduce || e.pointerType !== 'mouse' || !ref.current) return;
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
      <motion.div
        className="relative h-full w-full overflow-hidden rounded-[28px] shadow-[0_40px_80px_-30px_rgba(0,0,0,0.9)] ring-1 ring-white/10"
        style={{ rotateX, rotateY, scale: cardScale }}
      >
        {/* 1 · Fondo */}
        <motion.div className="absolute -inset-6" style={{ x: bg.x, y: bg.y, scale: bgScale }}>
          <div className="absolute inset-0 bg-[radial-gradient(60%_55%_at_50%_45%,#2a2a30_0%,#121215_55%,#060608_100%)]" />
          <div className="absolute left-1/2 top-[46%] h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/10" />
          <div className="absolute left-1/2 top-[46%] h-[26rem] w-[26rem] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/5" />
        </motion.div>

        {/* 2 · Reloj, dentro del recuadro */}
        <motion.div
          className="pointer-events-none absolute inset-x-0 bottom-16 top-5 flex items-center justify-center"
          style={{ x: watch.x, y: watch.y, scale: watchScale }}
        >
          <motion.img
            src="./img/citizen-nj0150-cut.webp"
            alt="Citizen Tsuyosa NJ0150-56E, automático de acero con esfera negra"
            className="h-full w-auto select-none [mask-image:linear-gradient(to_bottom,transparent_0%,#000_9%,#000_91%,transparent_100%)]"
            style={{ filter: shadow }}
            draggable={false}
          />
        </motion.div>

        {/* brillo que sigue al mouse */}
        <motion.div className="pointer-events-none absolute inset-0" style={{ background: glare }} />

        {/* 3 · Cartel con el nombre */}
        <motion.div
          className="glass absolute bottom-4 left-4 right-4 flex items-center justify-between rounded-2xl px-4 py-3"
          style={{ x: label.x, y: labelY, boxShadow: labelShadow }}
        >
          <div>
            <p className="text-[10px] uppercase tracking-[0.2em] text-chrome-400">En vidriera</p>
            <p className="font-display text-chrome-100">Citizen Tsuyosa</p>
          </div>
          <p className="font-mono text-xs text-chrome-400">NJ0150-56E</p>
        </motion.div>
      </motion.div>
    </div>
  );
}
