import { exigirTienda } from "@/lib/miTienda";
import { agruparClientes, type PedidoCliente } from "@/lib/clientes";
import ListaClientes from "./ListaClientes";

export const metadata = { title: "Clientes · PedidoMayor" };

export default async function PaginaClientes() {
  const { supabase, tienda } = await exigirTienda();
  const { data } = await supabase
    .from("pedidos")
    .select("codigo, cliente_nombre, cliente_celular, ciudad, total, unidades, estado, creado")
    .eq("tienda_id", tienda.id)
    .order("creado", { ascending: false })
    .limit(5000)
    .returns<PedidoCliente[]>();
  return <ListaClientes clientes={agruparClientes(data ?? [])} tienda={tienda.nombre} slug={tienda.slug} />;
}
