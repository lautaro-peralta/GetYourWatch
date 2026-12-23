import type { SupabaseClient } from '@supabase/supabase-js';
import { need } from './need';

// Se configura con VITE_SUPABASE_URL y VITE_SUPABASE_PUBLISHABLE_KEY (.env.local).
// Sin esas variables el sitio funciona en modo demo, con datos en el navegador.
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

export const hasBackend = Boolean(url && key);

// Links de los mails de cuenta.
// · Recuperar contraseña: el mail trae ?token_hash=…&type=recovery y se canjea con
//   verifyOtp. Funciona en cualquier navegador (también en la app del mail del celular).
// · Links con ?code= (flujo PKCE): solo funcionan en el navegador donde se pidieron, porque
//   ahí quedó guardada la clave. Si se abren en otro, se avisa en vez de no hacer nada.
type LinkState = { recovering: boolean; error: string | null };
let linkState: LinkState = { recovering: false, error: null };
const linkListeners = new Set<() => void>();
const setLink = (s: Partial<LinkState>) => {
  linkState = { ...linkState, ...s };
  linkListeners.forEach(fn => fn());
};
export const getLinkState = () => linkState;
export const clearLinkState = (s: Partial<LinkState>) => {
  linkState = { ...linkState, ...s };
};
export const onLinkState = (fn: () => void) => {
  linkListeners.add(fn);
  return () => {
    linkListeners.delete(fn);
  };
};

/* Recuperar contraseña sin depender del navegador: el pedido sale con flujo "implicit",
   así el link del mail vuelve con #access_token=…&type=recovery y sirve en cualquier
   navegador (con PKCE solo funcionaba en el mismo). Ese hash choca con las rutas #/,
   así que se lee y se limpia acá, antes de que arranque React. */
type Tokens = { access_token: string; refresh_token: string };
let recoveryTokens: Tokens | null = null;
if (typeof window !== 'undefined' && /[#&](access_token|error)=/.test(location.hash)) {
  const h = new URLSearchParams(location.hash.replace(/^#\/?/, ''));
  history.replaceState(null, '', location.pathname + location.search + '#/');
  const access_token = h.get('access_token');
  const refresh_token = h.get('refresh_token');
  if (h.get('type') === 'recovery' && access_token && refresh_token) recoveryTokens = { access_token, refresh_token };
  else if (h.get('error'))
    linkState.error =
      h.get('error_code') === 'otp_expired'
        ? 'El link venció o ya se usó. Pedí uno nuevo desde «¿Olvidaste tu contraseña?».'
        : 'No pudimos usar ese link. Pedí uno nuevo desde «¿Olvidaste tu contraseña?».';
}

const loadSdk = need(() => import('@supabase/supabase-js'));

/** Manda el mail de "olvidé mi contraseña" (ver recoveryTokens). */
export async function sendRecoveryEmail(email: string, captchaToken?: string) {
  const { createClient } = await loadSdk();
  const c = createClient(url!, key!, {
    auth: { flowType: 'implicit', persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'gyw-recovery' },
  });
  return c.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname, captchaToken });
}

const storageKey = () => `sb-${new URL(url!).hostname.split('.')[0]}-auth-token`;

function handleEmailLink(sb: SupabaseClient) {
  if (recoveryTokens) {
    const tokens = recoveryTokens;
    recoveryTokens = null;
    sb.auth.setSession(tokens).then(({ error }) => {
      setLink(
        error
          ? { error: 'El link venció o ya se usó. Pedí uno nuevo desde «¿Olvidaste tu contraseña?».' }
          : { recovering: true },
      );
    });
    return;
  }
  const params = new URLSearchParams(location.search);
  const cleanUrl = () => history.replaceState(null, '', location.pathname + location.hash);
  const tokenHash = params.get('token_hash');
  if (tokenHash && params.get('type') === 'recovery') {
    cleanUrl();
    sb.auth.verifyOtp({ token_hash: tokenHash, type: 'recovery' }).then(({ error }) => {
      setLink(
        error
          ? { error: 'El link venció o ya se usó. Pedí uno nuevo desde «¿Olvidaste tu contraseña?».' }
          : { recovering: true },
      );
    });
  } else if (params.has('code') && !localStorage.getItem(`${storageKey()}-code-verifier`)) {
    cleanUrl();
    setLink({
      error:
        'Abriste el link en otro navegador, así que no pudimos iniciar tu sesión acá. Si era para confirmar tu cuenta, ya quedó confirmada: entrá con tu mail y contraseña. Si era para cambiar la contraseña, pedí un link nuevo.',
    });
  }
}

/* supabase-js pesa más que toda la portada: se baja solo si hace falta (hay una
   sesión guardada, se vuelve de un mail, o se abre la cuenta o el carrito). */
let client: Promise<SupabaseClient> | null = null;
export function getSupabase() {
  client ??= loadSdk().then(
    ({ createClient }) => {
      const sb = createClient(url!, key!, {
        // PKCE: el enlace del mail vuelve con ?code=, que no choca con las rutas #/ del sitio.
        auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
      });
      // Se escucha apenas se crea el cliente, para no perder el aviso.
      sb.auth.onAuthStateChange(event => {
        if (event === 'PASSWORD_RECOVERY') setLink({ recovering: true });
      });
      handleEmailLink(sb);
      return sb;
    },
    e => {
      client = null; // sin conexión: se puede reintentar
      throw e;
    },
  );
  return client;
}

/** ¿Puede haber alguien con la sesión iniciada? (la clave es la que usa supabase-js por defecto) */
export function maybeSignedIn() {
  const params = new URLSearchParams(location.search);
  if (recoveryTokens || params.has('code') || params.has('token_hash')) return true;
  try {
    return localStorage.getItem(storageKey()) !== null;
  } catch {
    return false;
  }
}

/** Catálogo público, sin supabase-js. */
export async function fetchPublicProducts(): Promise<unknown[]> {
  const r = await fetch(`${url}/rest/v1/products?select=*&order=sort.asc`, { headers: { apikey: key! } });
  if (!r.ok) throw new Error(`productos: ${r.status}`);
  return r.json();
}
