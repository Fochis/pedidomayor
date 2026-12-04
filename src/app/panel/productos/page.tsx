import { exigirTienda } from "@/lib/miTienda";
import type { FilaProducto } from "@/lib/db";
import GestionProductos from "./GestionProductos";

export const metadata = { title: "Productos · PedidoMayor" };

export default async function PaginaProductos() {
  const { supabase, user, tienda } = await exigirTienda();
  const { data } = await supabase.from("productos").select("*, variantes(*)").eq("tienda_id", tienda.id).order("creado").returns<FilaProducto[]>();
  return <GestionProductos tienda={tienda} productos={data ?? []} usuarioId={user.id} />;
}
