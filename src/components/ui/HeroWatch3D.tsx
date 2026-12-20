import { useRef, useState, type PointerEvent } from 'react';
import { motion, useMotionValue, useSpring, useTransform } from 'motion/react';

/* Hero en tres planos de profundidad, con perspectiva real (preserve-3d):
   1. el fondo (panel de estudio), 2. el reloj recortado, que sobresale del
   panel arriba y abajo, y 3. el cartel con el nombre, más cerca todavía.
   Con el mouse la escena gira y los planos se separan (paralaje); sin mouse
   el reloj flota apenas. */
const SPRING = { stiffness: 140, damping: 18, mass: 0.6 };

export default function HeroWatch3D() {
  const ref = useRef<HTMLDivElement>(null);
  const [reduce] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const rotateY = useSpring(useTransform(px, v => v * 16), SPRING);
  const rotateX = useSpring(useTransform(py, v => v * -12), SPRING);
  const glareX = useTransform(px, v => `${50 + v * 60}%`);
  const glareY = useTransform(py, v => `${40 + v * 60}%`);

  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (reduce || e.pointerType !== 'mouse' || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    px.set((e.clientX - r.left) / r.width - 0.5);
    py.set((e.clientY - r.top) / r.height - 0.5);
  };
  const onLeave = () => {
    px.set(0);
    py.set(0);
  };

  return (
    <div
      ref={ref}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      className="relative mx-auto h-[500px] w-full max-w-md [perspective:1100px]"
    >
      <motion.div className="relative h-full w-full [transform-style:preserve-3d]" style={{ rotateX, rotateY }}>
        {/* 1 · Fondo */}
        <div className="absolute inset-x-0 bottom-14 top-14 overflow-hidden rounded-[28px] bg-[radial-gradient(70%_60%_at_50%_45%,#26262c_0%,#101013_60%,#060608_100%)] shadow-[0_40px_80px_-30px_rgba(0,0,0,0.9)] ring-1 ring-white/10 [transform:translateZ(0px)]">
          {/* aro de luz detrás del reloj */}
          <div className="absolute left-1/2 top-1/2 h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/10" />
          <div className="absolute left-1/2 top-1/2 h-96 w-96 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/5" />
          <motion.div
            className="pointer-events-none absolute inset-0"
            style={{
              background: useTransform(
                [glareX, glareY] as never,
                ([x, y]: string[]) => `radial-gradient(40% 35% at ${x} ${y}, rgba(255,255,255,0.10), transparent 70%)`
              ),
            }}
          />
          <p className="absolute left-5 top-4 font-mono text-[10px] tracking-[0.25em] text-chrome-500">AUTOMÁTICO · 8210</p>
        </div>

        {/* 2 · Reloj: sobresale del panel y proyecta sombra sobre él */}
        <motion.div
          className="pointer-events-none absolute inset-0 flex items-center justify-center"
          style={{ transform: 'translateZ(70px)' }}
        >
          <motion.img
            src="./img/citizen-nj0150-cut.webp"
            alt="Citizen Tsuyosa NJ0150-56E, automático de acero con esfera negra"
            className="h-[96%] w-auto max-w-none select-none [filter:drop-shadow(0_30px_30px_rgba(0,0,0,0.65))_drop-shadow(0_8px_10px_rgba(0,0,0,0.5))] [mask-image:linear-gradient(to_bottom,transparent_0%,#000_10%,#000_90%,transparent_100%)]"
            animate={reduce ? undefined : { y: [0, -8, 0] }}
            transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
            draggable={false}
          />
        </motion.div>

        {/* 3 · Cartel con el nombre, el plano más cercano */}
        <div
          className="glass absolute bottom-20 left-6 right-6 flex items-center justify-between rounded-2xl px-4 py-3"
          style={{ transform: 'translateZ(130px)' }}
        >
          <div>
            <p className="text-[10px] uppercase tracking-[0.2em] text-chrome-400">En vidriera</p>
            <p className="font-display text-chrome-100">Citizen Tsuyosa</p>
          </div>
          <p className="font-mono text-xs text-chrome-400">NJ0150-56E</p>
        </div>
      </motion.div>
    </div>
  );
}
