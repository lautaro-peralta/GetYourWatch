import { createClient } from '@supabase/supabase-js';

// Se configura con VITE_SUPABASE_URL y VITE_SUPABASE_PUBLISHABLE_KEY (.env.local).
// Sin esas variables el sitio funciona en modo demo, con datos en el navegador.
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

export const supabase = url && key
  ? createClient(url, key, {
      // PKCE: el enlace del mail vuelve con ?code=, que no choca con las rutas #/ del sitio.
      auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    })
  : null;

export const hasBackend = supabase !== null;

// El link de "olvidé mi contraseña" vuelve al sitio con una sesión de recuperación.
// Se escucha acá, apenas se crea el cliente, para no perder el aviso si llega antes
// de que React se monte.
let recoveryPending = false;
const recoveryListeners = new Set<() => void>();
supabase?.auth.onAuthStateChange(event => {
  if (event === 'PASSWORD_RECOVERY') {
    recoveryPending = true;
    recoveryListeners.forEach(fn => fn());
  }
});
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
