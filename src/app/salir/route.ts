import { NextResponse, type NextRequest } from "next/server";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { mismoOrigen } from "@/lib/api";

// Solo POST y desde nuestra página: otra web no puede cerrar la sesión de alguien con un enlace.
export async function POST(request: NextRequest) {
  if (!mismoOrigen(request)) return new Response("No permitido.", { status: 403 });
  const supabase = await crearClienteServidor();
  await supabase.auth.signOut();
  return NextResponse.redirect(new URL("/", request.url), { status: 303 });
}
