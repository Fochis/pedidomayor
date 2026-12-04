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
  // Fase 30: si activó la verificación en dos pasos y aún no escribió su código, la base no le muestra nada
  const { data: aalOk } = await supabase.rpc("pm_aal_ok");
  if (aalOk === false) redirect("/entrar/verificar?siguiente=/panel");
  // mi_tienda() devuelve la fila completa solo de la tienda propia o de la que me invitó
  // (los datos internos de las tiendas ya no se pueden leer directo de la tabla)
  const { data } = await supabase.rpc("mi_tienda");
  const mia = data as { rol: Rol; tienda: FilaTienda } | null;
  if (mia?.tienda) return { supabase, user, tienda: mia.tienda as FilaTienda | null, rol: mia.rol };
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
