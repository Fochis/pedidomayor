import { createClient } from "@supabase/supabase-js";

// Cliente sin sesión para datos públicos (catálogos). No lee cookies, así la página
// se puede guardar en caché y servir a muchos clientes sin consultar la base cada vez.
export function crearClientePublico() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
