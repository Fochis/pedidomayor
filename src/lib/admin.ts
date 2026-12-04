import { notFound, redirect } from "next/navigation";
import { crearClienteServidor } from "./supabase/servidor";

// Para las páginas de /admin: sin sesión → a entrar; sin ser administrador → la página "no existe".
export async function exigirAdmin(ruta: string) {
  const supabase = await crearClienteServidor();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/entrar?siguiente=${ruta}`);
  const { data: esAdmin } = await supabase.rpc("pm_es_admin");
  if (esAdmin !== true) notFound();
  return supabase;
}
