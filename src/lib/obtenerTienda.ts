import { cache } from "react";
import { buscarTienda } from "./tiendas";
import { aTienda, type FilaProducto, type FilaSucursal, type FilaTienda } from "./db";
import { crearClienteServidor } from "./supabase/servidor";

// Busca una tienda: primero la de ejemplo, luego en la base de datos.
export const obtenerTienda = cache(async (slug: string) => {
  const demo = buscarTienda(slug);
  if (demo) return demo;
  const supabase = await crearClienteServidor();
  const { data: tienda } = await supabase.from("tiendas").select("*").eq("slug", slug).maybeSingle<FilaTienda>();
  if (!tienda) return undefined;
  const { data: productos } = await supabase
    .from("productos")
    .select("*, variantes(*)")
    .eq("tienda_id", tienda.id)
    .eq("activo", true)
    .order("creado")
    .returns<FilaProducto[]>();
  const { data: sucursales } =
    tienda.tipo_local === "fisica"
      ? await supabase.from("sucursales").select("*").eq("tienda_id", tienda.id).order("orden").returns<FilaSucursal[]>()
      : { data: [] as FilaSucursal[] };
  return aTienda(tienda, productos ?? [], sucursales ?? []);
});
