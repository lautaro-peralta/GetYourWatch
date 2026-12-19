import { Link } from 'react-router-dom';
import { ArrowRight, ShieldCheck, MapPin, Truck, MessageCircle } from 'lucide-react';
import BlurText from '../components/reactbits/BlurText';
import ShinyText from '../components/reactbits/ShinyText';
import TiltedCard from '../components/reactbits/TiltedCard';
import MetalIcon from '../components/ui/MetalIcon';
import LiquidChrome from '../components/reactbits/LiquidChrome';
import ProductCard from '../components/ui/ProductCard';
import Coupon from '../components/ui/Coupon';
import { TIERS, WHATSAPP_URL } from '../data/catalog';
import { useStore } from '../store';

export default function Home() {
  const { products, featuredIds, notify, cartOpen, accountOpen } = useStore();
  const calm = cartOpen || accountOpen; // con un cartel abierto, nada se mueve detrás
  const featured = products.filter(p => featuredIds.includes(p.id)).slice(0, 3);

  return (
    <>
      {/* HERO */}
      <section className="mx-auto grid min-h-[100svh] max-w-6xl items-center gap-12 px-5 pb-16 pt-28 lg:grid-cols-[1.1fr_0.9fr]">
        <div>
          <p className="mb-5 flex items-center gap-2 text-xs uppercase tracking-[0.25em] text-chrome-400">
            <MapPin className="h-3.5 w-3.5" /> Rosario · Envíos a todo el país
          </p>
          <h1 className="font-display text-5xl font-light leading-[1.02] tracking-tight sm:text-7xl">
            <BlurText text="Relojes originales," animateBy="words" delay={90} className="text-chrome-100" />
            <ShinyText
              text="en tu muñeca."
              color="#8a8a94"
              shineColor="#ffffff"
              speed={3.2}
              className="pb-[0.12em] font-display font-normal leading-[1.1]"
            />
          </h1>
          <p className="mt-6 max-w-lg text-base leading-relaxed text-chrome-300 sm:text-lg">
            Trabajamos con marcas que conocemos a fondo, como Seiko, Citizen y Casio. Te decimos cuál te queda, te lo
            mostramos en mano y te lo llevás ajustado.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-x-3 gap-y-5">
            <Link to="/tienda" className="btn btn-chrome">
              Ver relojes <ArrowRight className="h-4 w-4" />
            </Link>
            <a href={WHATSAPP_URL} target="_blank" rel="noreferrer" className="btn btn-glass">
              <MessageCircle className="h-4 w-4" /> Consultanos
            </a>
            <Coupon code="WELCOME10" pct={10} onCopied={ok => notify(ok ? 'Copiado: WELCOME10' : 'Tu código: WELCOME10')} />
          </div>

        </div>

        <div className="relative mx-auto w-full max-w-md">
          <TiltedCard
            imageSrc="./img/hero-watch.webp"
            altText="Reloj automático de acero con esfera negra"
            containerHeight="460px"
            containerWidth="100%"
            imageHeight="460px"
            imageWidth="100%"
            rotateAmplitude={10}
            scaleOnHover={1.03}
            radius={28}
            glare={0.35}
            showTooltip={false}
            displayOverlayContent
            overlayContent={
              <div className="glass absolute bottom-4 left-4 right-4 flex items-center justify-between rounded-2xl px-4 py-3">
                <div>
                  <p className="text-[10px] uppercase tracking-[0.2em] text-chrome-400">En vidriera</p>
                  <p className="font-display text-chrome-100">Citizen Tsuyosa</p>
                </div>
                <p className="font-mono text-xs text-chrome-400">NJ0150-56E</p>
              </div>
            }
          />
        </div>
      </section>

      {/* PROMESAS */}
      <section className="mx-auto max-w-6xl px-5">
        <div className="glass grid rounded-[2rem] sm:grid-cols-3">
          {[
            { icon: ShieldCheck, t: 'Con caja y papeles', d: 'Cada reloj sale con su caja, manual y garantía de la marca. Te mostramos el número de serie antes de pagar.' },
            { icon: MapPin, t: 'Lo ves antes', d: 'Coordinamos en Rosario, te lo probás y te ajustamos la malla en el momento.' },
            { icon: Truck, t: 'Envío con seguro', d: '24 a 48 hs en Rosario y alrededores. Al resto del país, asegurado por el valor total.' },
          ].map(({ icon, t, d }) => (
            <div
              key={t}
              className="flex flex-col items-center px-8 py-10 text-center [&+&]:border-t [&+&]:border-white/10 sm:[&+&]:border-l sm:[&+&]:border-t-0"
            >
              <MetalIcon icon={icon} paused={calm} className="h-24 w-24" />
              <h3 className="mt-5 font-display text-xl text-chrome-100">{t}</h3>
              <p className="mt-2 max-w-xs text-sm leading-relaxed text-chrome-400">{d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* DESTACADOS */}
      <section className="mx-auto mt-28 max-w-6xl px-5">
        <div className="mb-8 flex items-end justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.25em] text-chrome-500">Lo que más sale</p>
            <h2 className="mt-2 font-display text-3xl sm:text-4xl">En vidriera esta semana</h2>
          </div>
          <Link to="/tienda" className="hidden items-center gap-1 text-sm text-chrome-300 hover:text-chrome-100 sm:flex">
            Ver todos <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {featured.map(p => (
            <ProductCard key={p.id} p={p} />
          ))}
        </div>
      </section>

      {/* NIVELES */}
      <section className="mx-auto mt-28 max-w-6xl px-5">
        <p className="text-xs uppercase tracking-[0.25em] text-chrome-500">Club GetYourWatch</p>
        <h2 className="mt-2 max-w-2xl font-display text-3xl sm:text-4xl">Cuanto más tiempo con nosotros, menos pagás.</h2>
        <p className="mt-3 max-w-xl text-chrome-400">
          Creás tu cuenta y empieza a contar. El descuento aparece solo en el carrito, no hay que pedir nada.
        </p>
        <div className="glass relative mt-10 rounded-[2rem] px-6 py-10 sm:px-10">
          {/* Línea de tiempo: los meses como cuenta de un reloj */}
          <div className="absolute left-10 right-10 top-10 hidden h-px bg-gradient-to-r from-white/5 via-white/30 to-white/60 lg:block" aria-hidden="true" />
          <ol className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
            {TIERS.map(t => (
              <li key={t.name} className="relative flex flex-col items-center text-center lg:pt-8">
                <span className={`metal-dot metal-${t.name.toLowerCase()} absolute top-0 hidden h-3 w-3 -translate-y-1/2 rounded-full lg:block`} aria-hidden="true" />
                <p className="font-mono text-xs text-chrome-500">{t.to === null ? `${t.from}+ meses` : `${t.from} a ${t.to} meses`}</p>
                <p className={`metal metal-${t.name.toLowerCase()} mt-3 font-display text-7xl font-semibold leading-none tracking-tight tabular-nums`}>
                  {t.pct}%
                </p>
                <p className="mt-2 text-xs uppercase tracking-[0.2em] text-chrome-500">de descuento</p>
                <h3 className="mt-4 font-display text-xl text-chrome-100">{t.name}</h3>
                <p className="mt-2 max-w-[16rem] text-sm leading-relaxed text-chrome-400">{t.perks}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* CTA CROMADO */}
      <section className="relative mx-auto mt-28 max-w-6xl overflow-hidden rounded-[2rem] px-5" style={{ height: 380 }}>
        <div className="absolute inset-0 overflow-hidden rounded-[2rem]">
          <LiquidChrome color="#b9bcc4" speed={calm ? 0 : 0.15} amplitude={0.25} interactive={!calm} />
        </div>
        <div className="pointer-events-none relative grid h-full place-items-center">
          <div className="glass pointer-events-auto max-w-lg rounded-3xl p-8 text-center">
            <h2 className="font-display text-3xl">¿No sabés cuál elegir?</h2>
            <p className="mt-3 text-chrome-300">
              Contanos para qué lo querés y cuánto querés gastar. Te mandamos dos o tres opciones con fotos reales.
            </p>
            <a href={WHATSAPP_URL} target="_blank" rel="noreferrer" className="btn btn-glass btn-lg btn-hover-wa mt-6">
              Escribinos
            </a>
          </div>
        </div>
      </section>
    </>
  );
}
