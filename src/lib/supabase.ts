import type { SupabaseClient } from '@supabase/supabase-js';

// Se configura con VITE_SUPABASE_URL y VITE_SUPABASE_PUBLISHABLE_KEY (.env.local).
// Sin esas variables el sitio funciona en modo demo, con datos en el navegador.
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

export const hasBackend = Boolean(url && key);

// El link de "olvidé mi contraseña" vuelve al sitio con una sesión de recuperación.
let recoveryPending = false;
const recoveryListeners = new Set<() => void>();
export const isRecoveryPending = () => recoveryPending;
export const clearRecovery = () => {
  recoveryPending = false;
};
export const onRecovery = (fn: () => void) => {
  recoveryListeners.add(fn);
  return () => {
    recoveryListeners.delete(fn);
  };
};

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
        if (event !== 'PASSWORD_RECOVERY') return;
        recoveryPending = true;
        recoveryListeners.forEach(fn => fn());
      });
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
  if (new URLSearchParams(location.search).has('code')) return true;
  try {
    return localStorage.getItem(`sb-${new URL(url!).hostname.split('.')[0]}-auth-token`) !== null;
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
