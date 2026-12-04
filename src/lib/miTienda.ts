import { cache } from "react";
import { redirect } from "next/navigation";
import { crearClienteServidor } from "./supabase/servidor";
import type { FilaTienda } from "./db";

export type Rol = "dueno" | "ayudante";

// Usuario con sesión, su tienda y su rol (una sola consulta por página gracias a cache).
// El dueño tiene su tienda; un ayudante (fase 17) trabaja en la tienda que lo invitó.
export const obtenerMiTienda = cache(async () => {
  const supabase = await crearClienteServidor();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/entrar");
  const { data: propia } = await supabase.from("tiendas").select("*").eq("dueno", user.id).maybeSingle<FilaTienda>();
  if (propia) return { supabase, user, tienda: propia as FilaTienda | null, rol: "dueno" as Rol };
  const { data: miembro } = await supabase.from("miembros").select("tienda_id").eq("usuario", user.id).maybeSingle<{ tienda_id: string }>();
  if (miembro) {
    const { data: ajena } = await supabase.from("tiendas").select("*").eq("id", miembro.tienda_id).maybeSingle<FilaTienda>();
    if (ajena) return { supabase, user, tienda: ajena as FilaTienda | null, rol: "ayudante" as Rol };
  }
  return { supabase, user, tienda: null as FilaTienda | null, rol: "dueno" as Rol };
});

// Nombre del usuario (tabla privada, solo él la puede leer)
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

// Para páginas solo del dueño (diseño, plan, equipo)
export async function exigirDueno() {
  const datos = await exigirTienda();
  if (datos.rol !== "dueno") redirect("/panel");
  return datos;
}
