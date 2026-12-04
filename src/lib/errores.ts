import { crearClienteNavegador } from "@/lib/supabase/cliente";

// Registro de errores propio (fase 18): se guardan en Supabase y el administrador los ve en /admin/errores.
// La base de datos borra correos y números largos del texto; aquí además se evita repetir y se ignora el ruido.

const IGNORAR = [
  /ResizeObserver loop/i,
  /^Script error\.?$/i, // errores de otros sitios sin detalle
  /chrome-extension:|moz-extension:|safari-extension:/i, // extensiones del navegador
  /NEXT_REDIRECT|NEXT_NOT_FOUND/, // redirecciones normales de Next.js
  /AbortError|The user aborted a request/i,
];

export function ignorarError(mensaje: string, detalle = "") {
  return !mensaje.trim() || IGNORAR.some((r) => r.test(mensaje) || r.test(detalle));
}

const enviados = new Set<string>();

export function reportarError(error: unknown, extra?: string) {
  try {
    if (typeof window === "undefined") return;
    const e = error instanceof Error ? error : new Error(typeof error === "string" ? error : JSON.stringify(error));
    const mensaje = (extra ? `${extra}: ` : "") + (e.message || e.name || "Error");
    const detalle = (e.stack ?? "").slice(0, 2000);
    if (ignorarError(mensaje, detalle)) return;
    const clave = `${mensaje}|${location.pathname}`;
    if (enviados.has(clave) || enviados.size >= 10) return; // máximo 10 distintos por página
    enviados.add(clave);
    void crearClienteNavegador()
      .rpc("registrar_error", {
        p_origen: "navegador",
        p_mensaje: mensaje,
        p_ruta: location.pathname,
        p_detalle: detalle || null,
        p_navegador: navigator.userAgent,
      })
      .then(() => undefined, () => undefined);
  } catch {
    // Reportar un error nunca debe causar otro.
  }
}
