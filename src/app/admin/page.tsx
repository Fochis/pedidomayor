import type { Metadata } from "next";
import CabeceraAdmin from "./Cabecera";
import { exigirAdmin } from "@/lib/admin";
import { diaClave } from "@/lib/formato";
import { resumenCobros, type Cobro, type Semana } from "@/lib/adminDatos";
import ListaTiendas, { type TiendaAdmin, type Totales } from "./ListaTiendas";
import GraficoCrecimiento from "./GraficoCrecimiento";

export const metadata: Metadata = { title: "Administración · PedidoMayor", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// Panel del administrador de PedidoMayor: todas las tiendas, sus números, crecimiento, cobros y planes.
// Solo lo ven los usuarios de la tabla privada `admins`; para el resto la página no existe.
export default async function PaginaAdmin() {
  const { supabase } = await exigirAdmin("/admin");

  const [r1, r2, r3, r4] = await Promise.all([
    supabase.rpc("admin_totales"),
    supabase.rpc("admin_tiendas"),
    supabase.rpc("admin_crecimiento", { p_semanas: 12 }),
    supabase.rpc("admin_cobros"),
  ]);
  const totales = r1.data as Totales | null;
  const tiendas = r2.data as TiendaAdmin[] | null;
  const error = r1.error ?? r2.error;
  const cobros = resumenCobros((r4.data as Cobro[] | null) ?? [], diaClave(new Date()));

  return (
    <main className="min-h-dvh bg-crema pb-16">
      <CabeceraAdmin activo="tiendas" />
      {error || !totales ? (
        <p className="contenedor py-10 text-center text-suave">No se pudieron cargar los datos. Recarga la página.</p>
      ) : (
        <ListaTiendas
          totales={totales}
          tiendas={tiendas ?? []}
          cobrado={{ esteMes: cobros.esteMes, mesPasado: cobros.mesPasado, disponible: !r4.error }}
          grafico={r3.data ? <GraficoCrecimiento semanas={r3.data as Semana[]} /> : null}
        />
      )}
    </main>
  );
}
