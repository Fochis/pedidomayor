import { cache } from "react";
import { redirect } from "next/navigation";
import { crearClienteServidor } from "./supabase/servidor";
import type { FilaTienda } from "./db";

// Usuario con sesión y su tienda (una sola consulta por página gracias a cache).
export const obtenerMiTienda = cache(async () => {
  const supabase = await crearClienteServidor();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/entrar");
  const { data: tienda } = await supabase.from("tiendas").select("*").eq("dueno", user.id).maybeSingle<FilaTienda>();
  return { supabase, user, tienda };
});

// Nombre del dueño (tabla privada, solo él la puede leer)
export const obtenerMiNombre = cache(async () => {
  const { supabase, user } = await obtenerMiTienda();
  const { data } = await supabase.from("perfiles").select("nombre").eq("usuario", user.id).maybeSingle<{ nombre: string | null }>();
  return data?.nombre ?? "";
});

// Para páginas del panel que necesitan sí o sí una tienda creada
export async function exigirTienda() {
  const datos = await obtenerMiTienda();
  if (!datos.tienda) redirect("/panel");
  return { ...datos, tienda: datos.tienda };
}
