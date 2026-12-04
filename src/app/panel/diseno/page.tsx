import { exigirTienda } from "@/lib/miTienda";
import { armarTema } from "@/lib/tema";
import type { FilaProducto } from "@/lib/db";
import EditorDiseno from "./EditorDiseno";

export const metadata = { title: "Diseño · PedidoMayor" };

export default async function PaginaDiseno() {
  const { supabase, tienda } = await exigirTienda();
  const { data } = await supabase.from("productos").select("*").eq("tienda_id", tienda.id).eq("activo", true).order("creado").limit(2).returns<FilaProducto[]>();
  const tema = armarTema({ principal: tienda.color_principal, acento: tienda.color_acento, fondo: tienda.color_fondo, cabecera: tienda.estilo_cabecera });
  return <EditorDiseno tienda={tienda} temaInicial={tema} productos={data ?? []} />;
}
