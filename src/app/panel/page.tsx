import { exigirTienda, obtenerMiNombre } from "@/lib/miTienda";
import type { FilaPedido, FilaProducto } from "@/lib/db";
import VistaResumen, { DESDE_DIAS } from "./VistaResumen";

export default async function Resumen() {
  const { supabase, tienda } = await exigirTienda();
  const desde = new Date(Date.now() - DESDE_DIAS * 86_400_000).toISOString();
  const [{ data: pedidos }, { data: productos }, miNombre] = await Promise.all([
    supabase.from("pedidos").select("*").eq("tienda_id", tienda.id).gte("creado", desde).order("creado", { ascending: false }).returns<FilaPedido[]>(),
    supabase.from("productos").select("*, variantes(*)").eq("tienda_id", tienda.id).returns<FilaProducto[]>(),
    obtenerMiNombre(),
  ]);
  return <VistaResumen tienda={tienda} pedidos={pedidos ?? []} productos={productos ?? []} miNombre={miNombre} />;
}
