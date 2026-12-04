import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { opcionesCookies } from "./cliente";

// Cliente de Supabase para páginas del servidor; lee la sesión desde las cookies.
export async function crearClienteServidor() {
  const almacen = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookieOptions: opcionesCookies,
      cookies: {
        getAll: () => almacen.getAll(),
        setAll: (lista) => {
          try {
            lista.forEach(({ name, value, options }) => almacen.set(name, value, options));
          } catch {
            // En páginas del servidor no se pueden escribir cookies; el middleware se encarga.
          }
        },
      },
    },
  );
}
