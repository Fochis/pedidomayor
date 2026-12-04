import type { Metadata } from "next";
import { exigirAdmin } from "@/lib/admin";
import type { Cobro } from "@/lib/adminDatos";
import CabeceraAdmin from "../Cabecera";
import ListaCobros, { type TiendaCorta } from "./ListaCobros";

export const metadata: Metadata = { title: "Cobros · Administración · PedidoMayor", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ tienda?: string }> };

// Lo que cada tienda te pagó. La app no cobra: aquí solo se anota lo que recibiste por Yape, Plin, etc.
export default async function PaginaCobros({ searchParams }: Props) {
  const { supabase } = await exigirAdmin("/admin/cobros");
  const { tienda } = await searchParams;
  const [r1, r2] = await Promise.all([supabase.rpc("admin_cobros"), supabase.rpc("admin_tiendas")]);
  const tiendas = ((r2.data as (TiendaCorta & { creado: string })[] | null) ?? [])
    .map((t) => ({ id: t.id, nombre: t.nombre, slug: t.slug, plan_vigente: t.plan_vigente, plan_hasta: t.plan_hasta }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
  const elegida = tienda && /^[0-9a-f-]{36}$/.test(tienda) && tiendas.some((t) => t.id === tienda) ? tienda : "";

  return (
    <main className="min-h-dvh bg-crema pb-16">
      <CabeceraAdmin activo="cobros" />
      <div className="contenedor space-y-6 py-6 lg:py-10">
        <div>
          <h1 className="font-display text-2xl font-extrabold sm:text-3xl">Cobros</h1>
          <p className="mt-1 max-w-2xl text-sm text-suave">
            Anota aquí lo que te paga cada tienda (por Yape, Plin, transferencia o efectivo). La app no cobra ni mueve dinero:
            esto es solo tu cuaderno de cuentas para saber cuánto ganas y quién te debe.
          </p>
        </div>
        {r1.error || r2.error ? (
          <p className="tarjeta text-center text-suave">No se pudieron cargar los cobros. Recarga la página.</p>
        ) : (
          <ListaCobros cobros={(r1.data as Cobro[] | null) ?? []} tiendas={tiendas} tiendaInicial={elegida} />
        )}
      </div>
    </main>
  );
}
