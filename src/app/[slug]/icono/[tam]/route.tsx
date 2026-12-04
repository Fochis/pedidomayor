import { ImageResponse } from "next/og";
import { obtenerTienda } from "@/lib/obtenerTienda";

// Ícono de la app de cada catálogo: el logo de la tienda (o su inicial) sobre su color.
// El contenido queda al centro para que se vea bien también en íconos redondos (maskable).
// Solo hay una fuente normal disponible: se "engrosa" la letra con sombras del mismo color.
function grosor(n: number) {
  const d = Math.max(1, Math.round(n * 0.008));
  const pasos = [];
  for (let a = 0; a < 360; a += 30) {
    const r = (a * Math.PI) / 180;
    pasos.push(`${(Math.cos(r) * d).toFixed(1)}px ${(Math.sin(r) * d).toFixed(1)}px 0 #fff`);
  }
  return pasos.join(", ");
}

export async function GET(_: Request, { params }: { params: Promise<{ slug: string; tam: string }> }) {
  const { slug, tam } = await params;
  if (!/^[a-z0-9-]{2,60}$/.test(slug)) return new Response("No encontrado", { status: 404 });
  const n = tam === "512" ? 512 : tam === "192" ? 192 : 0;
  const tienda = n ? await obtenerTienda(slug) : undefined;
  if (!tienda) return new Response("No encontrado", { status: 404 });
  const color = tienda.tema?.principal ?? "#b0124f";
  const inicial = (tienda.nombre.trim()[0] ?? "T").toUpperCase();
  const caja = Math.round(n * 0.62);

  return new ImageResponse(
    (
      <div style={{ width: n, height: n, display: "flex", alignItems: "center", justifyContent: "center", background: color }}>
        {tienda.logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={tienda.logoUrl} width={caja} height={caja} alt="" style={{ borderRadius: n * 0.12, objectFit: "cover", background: "#fff" }} />
        ) : (
          <div style={{ display: "flex", fontSize: n * 0.52, color: "#fff", textShadow: grosor(n) }}>{inicial}</div>
        )}
      </div>
    ),
    { width: n, height: n, headers: { "Cache-Control": "public, max-age=86400", "CDN-Cache-Control": "public, max-age=3600" } },
  );
}
