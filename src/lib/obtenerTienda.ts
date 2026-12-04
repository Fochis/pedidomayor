import { cache } from "react";
import { buscarTienda, type Tienda } from "./tiendas";
import { aTienda, COLUMNAS_PUBLICAS_TIENDA, type FilaProducto, type FilaSucursal, type FilaTienda } from "./db";
import { crearClientePublico } from "./supabase/publico";
import { fotoPorCdn } from "./fotosCdn";

function conFotosPorCdn(t: Tienda): Tienda {
  // (el logo queda con su dirección completa: lo usa también el ícono de la app)
  return { ...t, productos: t.productos.map((p) => ({ ...p, fotoUrl: fotoPorCdn(p.fotoUrl) })) };
}

// Busca una tienda: primero la de ejemplo, luego en la base de datos.
// Solo usa datos públicos (sin sesión), para que el catálogo se pueda guardar en caché.
export const obtenerTienda = cache(async (slug: string) => {
  const demo = buscarTienda(slug);
  if (demo) return demo;
  const supabase = crearClientePublico();
  const { data: tienda } = await supabase.from("tiendas").select(COLUMNAS_PUBLICAS_TIENDA).eq("slug", slug).maybeSingle<FilaTienda>();
  if (!tienda) return undefined;
  const [{ data: productos }, { data: sucursales }] = await Promise.all([
    supabase.from("productos").select("*, variantes(*)").eq("tienda_id", tienda.id).eq("activo", true).order("creado").returns<FilaProducto[]>(),
    tienda.tipo_local === "fisica"
      ? supabase.from("sucursales").select("*").eq("tienda_id", tienda.id).order("orden").returns<FilaSucursal[]>()
      : Promise.resolve({ data: [] as FilaSucursal[] }),
  ]);
  return conFotosPorCdn(aTienda(tienda, productos ?? [], sucursales ?? []));
});
