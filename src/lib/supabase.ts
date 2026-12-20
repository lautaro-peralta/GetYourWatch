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
