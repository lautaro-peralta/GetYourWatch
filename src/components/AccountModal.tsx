import * as m from 'motion/react-m';
import { AnimatePresence } from 'motion/react';
import { X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useOverlay } from '../lib/overlay';
import { useStore } from '../store';
import { tierFor, TIERS } from '../data/catalog';
import Turnstile, { TURNSTILE_SITE_KEY, type TurnstileHandle } from './Turnstile';

export default function AccountModal() {
  const {
    accountOpen, setAccountOpen, user, login, register, logout, backend, notify,
    sendReset, recovering, updatePassword, endRecovery, linkError, clearLinkError,
  } = useStore();
  const [tab, setTab] = useState<'in' | 'up'>('in');
  const [forgot, setForgot] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [captcha, setCaptcha] = useState<string | null>(null);
  const captchaRef = useRef<TurnstileHandle>(null);
  const navigate = useNavigate();

  // Al volver desde el link del mail, se abre directo en "Contraseña nueva".
  useEffect(() => {
    if (recovering) setAccountOpen(true);
  }, [recovering, setAccountOpen]);

  // Si el link del mail no sirvió, se abre la cuenta con el aviso y la opción de pedir otro.
  useEffect(() => {
    if (!linkError) return;
    setAccountOpen(true);
    setTab('in');
    setError(null);
    setInfo(linkError);
    clearLinkError();
  }, [linkError, clearLinkError, setAccountOpen]);

  const close = () => {
    setAccountOpen(false);
    setError(null);
    setInfo(null);
    setForgot(false);
    if (recovering) endRecovery();
  };
  useOverlay(accountOpen, 'sheet', close);

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy) return;
    const f = new FormData(e.currentTarget);
    setInfo(null);

    if (recovering) {
      const password = String(f.get('password'));
      if (password !== String(f.get('password2'))) return setError('Las contraseñas no coinciden.');
      setBusy(true);
      setError(null);
      const r = await updatePassword(password);
      setBusy(false);
      if (r.error) return setError(r.error);
      endRecovery();
      notify('Listo: tu contraseña quedó cambiada');
      return;
    }

    if (backend && TURNSTILE_SITE_KEY && !captcha) {
      setError('Estamos comprobando que no seas un bot. Si aparece un recuadro, marcalo y volvé a intentar.');
      return;
    }
    setBusy(true);
    setError(null);
    const token = captcha ?? undefined;
    const email = String(f.get('email'));
    const r = forgot
      ? await sendReset(email, token)
      : tab === 'in'
        ? await login(email, String(f.get('password')), token)
        : await register(String(f.get('name')), email, String(f.get('password')), token);
    captchaRef.current?.reset();
    setBusy(false);
    setError(r.error ?? null);
    setInfo(r.info ?? null);
  };

  const toggleForgot = (v: boolean) => {
    setForgot(v);
    setError(null);
    setInfo(null);
  };

  const quick = async (email: string) => setError((await login(email, 'demo1234')).error ?? null);

  const view = recovering ? 'recover' : user ? 'profile' : 'auth';
  const label = busy ? 'Un momento…' : forgot ? 'Mandarme el link' : tab === 'in' ? 'Entrar' : 'Crear cuenta';

  return (
    <AnimatePresence>
      {accountOpen && <m.div key="haze" className="haze fixed inset-0 z-50" exit={{ opacity: 0 }} transition={{ duration: 0.15 }} />}
      {accountOpen && (
        <m.div
          key="account"
          className="veil fixed inset-0 z-50 grid place-items-center overflow-y-auto overflow-x-hidden overscroll-contain p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={close}
        >
          <m.div
            role="dialog"
            aria-modal="true"
            aria-label="Tu cuenta"
            onClick={e => e.stopPropagation()}
            className="glass glass-panel w-full max-w-md rounded-3xl p-6"
            initial={{ y: 24, scale: 0.97 }}
            animate={{ y: 0, scale: 1 }}
            exit={{ y: 24, scale: 0.97 }}
          >
            <div className="mb-5 flex items-center justify-between">
              <h2 className="font-display text-xl">
                {view === 'recover' ? 'Contraseña nueva' : user ? `Hola, ${user.name.split(' ')[0]}` : 'Tu cuenta'}
              </h2>
              <button data-first onClick={close} aria-label="Cerrar" className="rounded-full p-2 hover:bg-white/10">
                <X className="h-5 w-5" />
              </button>
            </div>

            <AutoHeight>
            <AnimatePresence mode="wait" initial={false}>
            {view === 'recover' ? (
              <m.div key="recover" {...swap}>
                <p className="mb-4 text-sm text-chrome-400">Elegí una contraseña nueva para tu cuenta. Tiene que tener al menos 8 caracteres.</p>
                <form onSubmit={onSubmit}>
                  <div className="space-y-3">
                    <Field name="password" label="Contraseña nueva" type="password" autoComplete="new-password" minLength={8} />
                    <Field name="password2" label="Repetila" type="password" autoComplete="new-password" minLength={8} />
                  </div>
                  <AnimatePresence initial={false}>
                    {error && (
                      <Reveal key="error" top>
                        <p className="text-sm text-red-300" role="alert">{error}</p>
                      </Reveal>
                    )}
                  </AnimatePresence>
                  <button className="btn btn-chrome mt-3 w-full" disabled={busy} aria-busy={busy}>
                    <AnimatePresence mode="wait" initial={false}>
                      <m.span
                        key={busy ? 'busy' : 'save'}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.2 }}
                      >
                        {busy ? 'Un momento…' : 'Guardar contraseña'}
                      </m.span>
                    </AnimatePresence>
                  </button>
                </form>
              </m.div>
            ) : view === 'profile' ? (
              <m.div key="profile" {...swap}>
              <Profile
                onPanel={() => {
                  close();
                  navigate('/panel');
                }}
                onLogout={async () => {
                  await logout();
                  close();
                }}
              />
              </m.div>
            ) : (
              <m.div key="auth" {...swap}>
                <div className="relative mb-5 grid grid-cols-2 rounded-full bg-white/5 p-1 text-sm">
                  {(['in', 'up'] as const).map(t => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => {
                        setTab(t);
                        setForgot(false);
                        setError(null);
                        setInfo(null);
                      }}
                      aria-pressed={tab === t}
                      className={`relative rounded-full py-2 transition-colors duration-300 ${tab === t ? 'text-carbon-950' : 'text-chrome-400 hover:text-chrome-200'}`}
                    >
                      {tab === t && (
                        <m.span
                          layoutId="auth-tab"
                          className="absolute inset-0 rounded-full bg-chrome-100"
                          transition={{ type: 'spring', stiffness: 380, damping: 34 }}
                        />
                      )}
                      <span className="relative">{t === 'in' ? 'Entrar' : 'Crear cuenta'}</span>
                    </button>
                  ))}
                </div>
                <form onSubmit={onSubmit}>
                  <AnimatePresence initial={false}>
                    {tab === 'up' && (
                      <Reveal key="name">
                        <Field name="name" label="Nombre y apellido" autoComplete="name" />
                      </Reveal>
                    )}
                    {forgot && (
                      <Reveal key="forgot-hint">
                        <p className="text-sm text-chrome-400">Poné el mail de tu cuenta y te mandamos un link para elegir una contraseña nueva.</p>
                      </Reveal>
                    )}
                  </AnimatePresence>
                  <Field name="email" label="Mail" type="email" autoComplete="email" />
                  <AnimatePresence initial={false}>
                    {!forgot && (
                      <Reveal key="password" top>
                        <Field
                          name="password"
                          label="Contraseña"
                          type="password"
                          autoComplete={tab === 'in' ? 'current-password' : 'new-password'}
                        />
                      </Reveal>
                    )}
                  </AnimatePresence>
                  <AnimatePresence initial={false}>
                    {tab === 'in' && (
                      <Reveal key="forgot-link" top>
                        <button
                          type="button"
                          onClick={() => toggleForgot(!forgot)}
                          className="text-xs text-chrome-400 underline-offset-4 transition-colors hover:text-chrome-100 hover:underline"
                        >
                          {forgot ? '← Volver a entrar' : '¿Olvidaste tu contraseña?'}
                        </button>
                      </Reveal>
                    )}
                  </AnimatePresence>
                  <AnimatePresence initial={false}>
                    {error && (
                      <Reveal key="error" top>
                        <p className="text-sm text-red-300" role="alert">{error}</p>
                      </Reveal>
                    )}
                    {info && (
                      <Reveal key="info" top>
                        <p className="rounded-2xl bg-white/5 px-4 py-3 text-sm text-chrome-200 ring-1 ring-white/10" role="status">{info}</p>
                      </Reveal>
                    )}
                  </AnimatePresence>
                  {backend && <Turnstile ref={captchaRef} onToken={setCaptcha} />}
                  <button className="btn btn-chrome mt-3 w-full" disabled={busy} aria-busy={busy}>
                    <AnimatePresence mode="wait" initial={false}>
                      <m.span
                        key={label}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.2 }}
                      >
                        {label}
                      </m.span>
                    </AnimatePresence>
                  </button>
                  <AnimatePresence initial={false}>
                    {tab === 'up' && (
                      <Reveal key="promo" top>
                        <p className="text-center text-xs text-chrome-500">Con tu primera compra tenés 10% off con WELCOME10.</p>
                      </Reveal>
                    )}
                  </AnimatePresence>
                </form>

                {/* Solo en el modo demo (sin Supabase configurado) */}
                {!backend && (
                <div className="mt-6 border-t border-dashed border-white/15 pt-4">
                  <p className="mb-2 text-xs text-chrome-500">Cuentas de prueba (solo en la demo)</p>
                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <Demo label="Cliente nuevo" sub="Sin compras" onClick={() => quick('nuevo@gyw.com')} />
                    <Demo label="Cliente Oro" sub="3 compras" onClick={() => quick('oro@gyw.com')} />
                    <Demo label="Admin" sub="Panel" onClick={() => quick('admin@gyw.com')} />
                  </div>
                </div>
                )}
              </m.div>
            )}
            </AnimatePresence>
            </AutoHeight>
          </m.div>
        </m.div>
      )}
    </AnimatePresence>
  );
}

const EASE = [0.22, 0.8, 0.24, 1] as const;

/* Cambio entre formulario y perfil: fundido con un leve desplazamiento */
const swap = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -8 },
  transition: { duration: 0.25, ease: EASE },
};

/* Anima el alto del contenido cuando cambia (perfil ↔ formulario, campos que
   entran o salen), así el cartel nunca cambia de tamaño de golpe. */
function AutoHeight({ children }: { children: React.ReactNode }) {
  const inner = useRef<HTMLDivElement>(null);
  const [h, setH] = useState<number | 'auto'>('auto');
  useEffect(() => {
    const el = inner.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setH(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <m.div animate={{ height: h }} transition={{ duration: 0.35, ease: EASE }} className="overflow-hidden">
      <div ref={inner}>{children}</div>
    </m.div>
  );
}

/* Campo que aparece o desaparece: abre su alto y se funde, sin saltos */
function Reveal({ children, top = false }: { children: React.ReactNode; top?: boolean }) {
  return (
    <m.div
      initial={{ height: 0, opacity: 0 }}
      animate={{ height: 'auto', opacity: 1 }}
      exit={{ height: 0, opacity: 0 }}
      transition={{ duration: 0.35, ease: EASE }}
      className="overflow-hidden"
    >
      <div className={top ? 'pt-3' : 'pb-3'}>{children}</div>
    </m.div>
  );
}

function Profile({ onPanel, onLogout }: { onPanel: () => void; onLogout: () => void }) {
  const { user } = useStore();
  if (!user) return null;
  const tier = tierFor(user.purchases);
  const next = TIERS[TIERS.indexOf(tier) + 1];
  const progress = next ? (user.purchases - tier.from) / (next.from - tier.from) : 1;
  return (
    <div className="space-y-4 text-sm">
      <div className="rounded-2xl bg-white/[0.04] p-4 ring-1 ring-white/10">
        <p className="text-xs uppercase tracking-[0.2em] text-chrome-500">Tu nivel</p>
        <p className="text-chrome mt-1 font-display text-3xl">{tier.name}</p>
        <p className="mt-1 text-chrome-400">
          {tier.pct > 0 ? `${tier.pct}% off en todo` : 'Todavía sin descuento'} · {user.purchases} {user.purchases === 1 ? 'compra' : 'compras'}
        </p>
        {next && (
          <>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10">
              <m.div
                className="h-full rounded-full bg-chrome-200"
                initial={{ width: 0 }}
                animate={{ width: `${Math.round(progress * 100)}%` }}
                transition={{ duration: 0.9, delay: 0.2, ease: EASE }}
              />
            </div>
            <p className="mt-2 text-xs text-chrome-500">
              {next.from - user.purchases === 1 ? 'Te falta 1 compra' : `Te faltan ${next.from - user.purchases} compras`} para {next.name} ({next.pct}% off).
            </p>
          </>
        )}
      </div>
      {user.admin && (
        <button onClick={onPanel} className="btn btn-chrome w-full">Ir al panel</button>
      )}
      <button onClick={onLogout} className="btn btn-glass w-full">Salir</button>
    </div>
  );
}

const Field = ({ label, ...props }: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) => (
  <label className="block text-sm">
    <span className="mb-1 block text-chrome-400">{label}</span>
    <input
      required
      {...props}
      className="w-full rounded-2xl bg-white/5 px-4 py-2.5 ring-1 ring-white/10 outline-none transition focus:ring-white/35"
    />
  </label>
);

const Demo = ({ label, sub, onClick }: { label: string; sub: string; onClick: () => void }) => (
  <button onClick={onClick} className="rounded-2xl bg-white/5 p-2.5 text-left ring-1 ring-white/10 transition hover:bg-white/10">
    <span className="block text-chrome-200">{label}</span>
    <span className="text-chrome-500">{sub}</span>
  </button>
);
