import type { Metadata } from "next";
import Logo from "@/components/Logo";
import { obtenerMiTienda } from "@/lib/miTienda";
import CrearTienda from "./CrearTienda";
import MarcoPanel from "./MarcoPanel";

export const metadata: Metadata = { title: "Mi panel · PedidoMayor" };

export default async function LayoutPanel({ children }: { children: React.ReactNode }) {
  const { supabase, user, tienda, rol } = await obtenerMiTienda();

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
  const { data: esAdmin } = await supabase.rpc("pm_es_admin");
  return (
    <MarcoPanel tienda={tienda} correo={user.email ?? ""} nuevos={nuevos} esAdmin={esAdmin === true} rol={rol}>
      {children}
    </MarcoPanel>
  );
}
