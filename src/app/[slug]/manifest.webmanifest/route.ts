import { obtenerTienda } from "@/lib/obtenerTienda";
import { nombreCorto } from "@/lib/texto";

// App instalable del catálogo de cada tienda (para sus clientes): abre directo su catálogo.
export async function GET(_: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!/^[a-z0-9-]{2,60}$/.test(slug)) return new Response("No encontrado", { status: 404 });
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
    headers: { "Content-Type": "application/manifest+json; charset=utf-8", "Cache-Control": "public, max-age=3600", "CDN-Cache-Control": "public, max-age=600" },
  });
}
