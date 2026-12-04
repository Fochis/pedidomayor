import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import Logo from "@/components/Logo";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import ListaTiendas, { type TiendaAdmin, type Totales } from "./ListaTiendas";

export const metadata: Metadata = { title: "Administración · PedidoMayor", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// Panel del administrador de PedidoMayor: todas las tiendas, sus números y pausar/reactivar.
// Solo lo ven los usuarios de la tabla privada `admins`; para el resto la página no existe.
export default async function PaginaAdmin() {
  const supabase = await crearClienteServidor();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/entrar");
  const { data: esAdmin } = await supabase.rpc("pm_es_admin");
  if (esAdmin !== true) notFound();

  const [r1, r2] = await Promise.all([supabase.rpc("admin_totales"), supabase.rpc("admin_tiendas")]);
  const totales = r1.data as Totales | null;
  const tiendas = r2.data as TiendaAdmin[] | null;
  const error = r1.error ?? r2.error;

  return (
    <main className="min-h-dvh bg-crema pb-16">
      <header className="bg-ink text-white">
        <div className="contenedor flex h-16 items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Logo claro href="/admin" />
            <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-semibold">Administración</span>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/panel" className="rounded-lg border border-white/30 px-3 py-2 text-sm font-semibold hover:bg-white/10">Mi panel</Link>
            <form action="/salir" method="post">
              <button className="rounded-lg border border-white/30 px-3 py-2 text-sm font-semibold hover:bg-white/10">Salir</button>
            </form>
          </div>
        </div>
      </header>
      {error || !totales ? (
        <p className="contenedor py-10 text-center text-suave">No se pudieron cargar los datos. Recarga la página.</p>
      ) : (
        <ListaTiendas totales={totales} tiendas={tiendas ?? []} />
      )}
    </main>
  );
}
