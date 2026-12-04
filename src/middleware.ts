import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { opcionesCookies } from "@/lib/supabase/cliente";

// Mantiene viva la sesión del negocio en cada visita.
export async function middleware(request: NextRequest) {
  let respuesta = NextResponse.next({ request });
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookieOptions: opcionesCookies,
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (lista) => {
          lista.forEach(({ name, value }) => request.cookies.set(name, value));
          respuesta = NextResponse.next({ request });
          lista.forEach(({ name, value, options }) => respuesta.cookies.set(name, value, options));
        },
      },
    },
  );
  await supabase.auth.getUser();
  return respuesta;
}

export const config = {
  matcher: ["/panel/:path*", "/admin", "/admin/:path*", "/unirse/:path*", "/entrar", "/entrar/:path*", "/auth/:path*", "/salir", "/nueva-clave"],
};
