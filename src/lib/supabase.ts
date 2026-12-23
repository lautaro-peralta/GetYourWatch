import type { SupabaseClient } from '@supabase/supabase-js';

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

const storageKey = () => `sb-${new URL(url!).hostname.split('.')[0]}-auth-token`;

function handleEmailLink(sb: SupabaseClient) {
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
  client ??= import('@supabase/supabase-js').then(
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
  if (params.has('code') || params.has('token_hash')) return true;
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
