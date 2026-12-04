import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import Logo from "@/components/Logo";
import { obtenerMiTienda } from "@/lib/miTienda";
import CrearTienda from "./CrearTienda";
import MarcoPanel from "./MarcoPanel";
import CierreInactividad from "@/components/CierreInactividad";

export const metadata: Metadata = { title: "Mi panel · PedidoMayor" };

export default async function LayoutPanel({ children }: { children: React.ReactNode }) {
  const { supabase, user, tienda, rol } = await obtenerMiTienda();
  // El administrador es una cuenta aparte, sin tienda (fase 27): va directo a Administración
  // (fase 30: aunque todavía le falte activar o escribir su código, /admin se encarga)
  const { data: estadoAdmin } = await supabase.rpc("pm_estado_admin");
  if (estadoAdmin && estadoAdmin !== "no") redirect("/admin");

  if (!tienda) {
    // ¿Tiene una invitación de ayudante para su correo? (vale desde cualquier equipo)
    const { data: inv } = await supabase.rpc("mi_invitacion");
    const invitacion = (inv as { codigo: string; tienda: string }[] | null)?.[0] ?? null;
    return (
      <main className="min-h-dvh bg-crema pb-16">
        <header className="bg-mag text-white">
          <div className="contenedor flex h-16 items-center justify-between">
            <Logo claro />
            <form action="/salir" method="post">
              <button className="rounded-lg border border-white/30 px-3 py-2 text-sm font-semibold text-white hover:bg-white/10">Salir</button>
            </form>
          </div>
        </header>
        <CrearTienda correo={user.email ?? ""} invitacion={invitacion} />
      </main>
    );
  }

  const { count } = await supabase.from("pedidos").select("id", { count: "exact", head: true }).eq("tienda_id", tienda.id).eq("estado", "nuevo");
  const nuevos = count ?? 0;
  // Ayudante sin sus datos completos: se lo recordamos en todas las páginas
  let faltanDatos = false;
  if (rol === "ayudante") {
    const { data: p } = await supabase.from("perfiles").select("nombre, dni, celular").eq("usuario", user.id).maybeSingle();
    faltanDatos = !p?.nombre || !p?.dni || !p?.celular;
  }
  return (
    <MarcoPanel tienda={tienda} correo={user.email ?? ""} nuevos={nuevos} rol={rol}>
      <CierreInactividad />
      {faltanDatos && (
        <div className="contenedor pt-4">
          <Link href="/panel/perfil" className="block rounded-2xl bg-corn-claro p-3 text-sm text-cafe">
            <b>Completa tus datos:</b> el dueño de {tienda.nombre} necesita tu nombre, DNI y celular. Toca aquí →
          </Link>
        </div>
      )}
      {children}
    </MarcoPanel>
  );
}
