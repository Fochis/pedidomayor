import { exigirTienda } from "@/lib/miTienda";
import type { FilaPedido } from "@/lib/db";
import ListaPedidos from "./ListaPedidos";

export const metadata = { title: "Pedidos · PedidoMayor" };

export default async function PaginaPedidos({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = ((await searchParams).q ?? "").slice(0, 40);
  const { supabase, tienda } = await exigirTienda();
  const { data } = await supabase.from("pedidos").select("*").eq("tienda_id", tienda.id).order("creado", { ascending: false }).limit(300).returns<FilaPedido[]>();
  return <ListaPedidos pedidos={data ?? []} tienda={tienda.nombre} slug={tienda.slug} tiendaId={tienda.id} diasCancelar={tienda.cancelar_sin_pago_dias === undefined ? 3 : tienda.cancelar_sin_pago_dias} busquedaInicial={q} />;
}
