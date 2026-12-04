import type { NextRequest } from "next/server";
import { ipDe, limiteMemoria } from "@/lib/api";

// Fotos públicas de productos y logos servidas por nuestro dominio.
// Supabase las entrega con "no-cache", así que cada visita gastaba su transferencia gratis.
// Aquí las pedimos una vez y Vercel las guarda en su caché 30 días (los nombres son únicos,
// una foto nueva tiene otro nombre). Solo lee del bucket público "fotos".
const ORIGEN = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/fotos/`;

export async function GET(req: NextRequest, { params }: { params: Promise<{ ruta: string[] }> }) {
  const { ruta } = await params;
  const camino = ruta.join("/");
  if (!limiteMemoria(`fotos:${ipDe(req)}`, 600, 60_000)) return new Response("Demasiados intentos", { status: 429 });
  if (!/^[a-f0-9-]{36}\/[A-Za-z0-9_-]{1,80}\.(jpg|jpeg|png|webp)$/.test(camino)) return new Response("No encontrado", { status: 404 });

  const r = await fetch(ORIGEN + camino, { signal: AbortSignal.timeout(10000) }).catch(() => null);
  if (!r || !r.ok) return new Response("No encontrado", { status: r?.status === 404 || r?.status === 400 ? 404 : 502, headers: { "Cache-Control": "no-store" } });

  return new Response(r.body, {
    headers: {
      "Content-Type": r.headers.get("content-type") ?? "image/jpeg",
      "Cache-Control": "public, max-age=604800, immutable",
      "CDN-Cache-Control": "public, max-age=2592000",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
