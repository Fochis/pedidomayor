import { createBrowserClient } from "@supabase/ssr";

// Cookies de sesión: en producción solo viajan por https (fase 26)
export const opcionesCookies = { secure: process.env.NODE_ENV === "production", sameSite: "lax" as const, path: "/" };

// Cliente de Supabase para usar dentro del navegador (componentes "use client").
export function crearClienteNavegador() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookieOptions: opcionesCookies },
  );
}
