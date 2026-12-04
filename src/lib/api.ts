import type { NextRequest } from "next/server";

// Ayudas de seguridad para las rutas /api y de servidor.

// ¿La petición viene de nuestra propia página? (protege contra CSRF: otra web no puede
// hacer que el navegador de un usuario con sesión llame a nuestras rutas)
export function mismoOrigen(req: NextRequest) {
  const sitio = req.headers.get("sec-fetch-site");
  if (sitio && sitio !== "same-origin" && sitio !== "none") return false;
  const origen = req.headers.get("origin");
  if (origen && origen !== req.nextUrl.origin) return false;
  return true;
}

// IP del cliente. En Vercel "x-real-ip" y "x-forwarded-for" los pone Vercel (el cliente no puede falsificarlos).
export function ipDe(req: NextRequest) {
  return req.headers.get("x-real-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "sin-ip";
}

// Límite rápido por IP en la memoria del servidor (primera barrera, antes de tocar la base).
// Cada copia del servidor lleva su propia cuenta; el límite firme por usuario está en la base (limite_api).
const ventanas = new Map<string, number[]>();
export function limiteMemoria(clave: string, maximo: number, ms: number) {
  const ahora = Date.now();
  const lista = (ventanas.get(clave) ?? []).filter((t) => ahora - t < ms);
  if (lista.length >= maximo) {
    ventanas.set(clave, lista);
    return false;
  }
  lista.push(ahora);
  ventanas.set(clave, lista);
  if (ventanas.size > 5000) ventanas.clear(); // que no crezca sin fin
  return true;
}

export function respuestaError(mensaje: string, estado: number) {
  return Response.json({ error: mensaje }, { status: estado, headers: { "Cache-Control": "no-store" } });
}
