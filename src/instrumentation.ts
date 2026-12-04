import type { Instrumentation } from "next";

export function register() {}

// Errores del servidor (páginas y rutas que fallan): se guardan con registrar_error (fase 18).
export const onRequestError: Instrumentation.onRequestError = async (error, request) => {
  try {
    const e = error as Error & { digest?: string };
    const mensaje = `${e.message || "Error del servidor"}${e.digest ? ` (${e.digest})` : ""}`;
    if (/NEXT_REDIRECT|NEXT_NOT_FOUND|NEXT_HTTP_ERROR/.test(mensaje)) return;
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const clave = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !clave) return;
    await fetch(`${url}/rest/v1/rpc/registrar_error`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: clave, Authorization: `Bearer ${clave}` },
      body: JSON.stringify({
        p_origen: "servidor",
        p_mensaje: mensaje,
        p_ruta: request.path,
        p_detalle: (e.stack ?? "").slice(0, 2000) || null,
        p_navegador: null,
      }),
      signal: AbortSignal.timeout(3000),
    });
  } catch {
    // Nunca romper la respuesta por no poder guardar el error.
  }
};
