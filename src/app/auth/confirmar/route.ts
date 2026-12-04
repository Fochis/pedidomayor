import { NextResponse, type NextRequest } from "next/server";
import { destinoSeguro } from "@/lib/texto";
import { crearClienteServidor } from "@/lib/supabase/servidor";

// Aquí llega el usuario después de tocar un enlace del correo (confirmar cuenta o recuperar contraseña).
export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const siguiente = url.searchParams.get("siguiente") ?? undefined;
  // Solo rutas internas simples (letras, números, - y /), para que nadie use este enlace para mandar a otra página.
  const destino = destinoSeguro(siguiente);

  if (code) {
    const supabase = await crearClienteServidor();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(destino, url.origin));
  }
  if (destino === "/nueva-clave") {
    // El enlace venció o se abrió en otro navegador: pedir uno nuevo.
    return NextResponse.redirect(new URL("/recuperar?vencido=1", url.origin));
  }
  return NextResponse.redirect(new URL("/entrar?confirmado=1", url.origin));
}
