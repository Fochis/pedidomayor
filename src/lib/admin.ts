import { notFound, redirect } from "next/navigation";
import { crearClienteServidor } from "./supabase/servidor";

export type EstadoAdmin = "no" | "sin_mfa" | "verificar" | "ok";

// Para las páginas de /admin: sin sesión → a entrar; sin ser administrador → la página "no existe".
// Fase 30: el administrador está obligado a usar la verificación en dos pasos.
//   sin_mfa   → primero la activa en /admin/seguridad
//   verificar → entró solo con la contraseña: escribe su código
export async function exigirAdmin(ruta: string, { permitirSinMfa = false } = {}) {
  const supabase = await crearClienteServidor();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/entrar?siguiente=${ruta}`);
  const { data } = await supabase.rpc("pm_estado_admin");
  const estado = (data as EstadoAdmin | null) ?? "no";
  if (estado === "no") notFound();
  if (estado === "verificar") redirect(`/entrar/verificar?siguiente=${ruta}`);
  if (estado === "sin_mfa" && !permitirSinMfa) redirect("/admin/seguridad");
  return { supabase, estado };
}
