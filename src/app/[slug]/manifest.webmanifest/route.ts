import { obtenerTienda } from "@/lib/obtenerTienda";

// App instalable del catálogo de cada tienda (para sus clientes): abre directo su catálogo.
// Nombre corto para debajo del ícono: palabras completas hasta 15 letras
function nombreCorto(nombre: string) {
  if (nombre.length <= 15) return nombre;
  let corto = "";
  for (const p of nombre.split(/\s+/)) {
    if ((corto ? corto.length + 1 : 0) + p.length > 15) break;
    corto = corto ? `${corto} ${p}` : p;
  }
  return corto || nombre.slice(0, 15);
}

export async function GET(_: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const tienda = await obtenerTienda(slug);
  if (!tienda || tienda.pausada) return new Response("No encontrado", { status: 404 });
  const color = tienda.tema?.principal ?? "#b0124f";
  const fondo = tienda.tema?.fondo ?? "#fbf7f2";
  const nombre = tienda.nombre;
  const manifiesto = {
    id: `/${slug}`,
    name: nombre,
    short_name: nombreCorto(nombre),
    description: tienda.descripcion,
    lang: "es-PE",
    start_url: `/${slug}`,
    scope: `/${slug}`,
    display: "standalone",
    orientation: "portrait",
    background_color: fondo,
    theme_color: color,
    icons: [192, 512].flatMap((n) => [
      { src: `/${slug}/icono/${n}`, sizes: `${n}x${n}`, type: "image/png", purpose: "any" },
      { src: `/${slug}/icono/${n}`, sizes: `${n}x${n}`, type: "image/png", purpose: "maskable" },
    ]),
  };
  return new Response(JSON.stringify(manifiesto), {
    headers: { "Content-Type": "application/manifest+json; charset=utf-8", "Cache-Control": "public, max-age=3600" },
  });
}
