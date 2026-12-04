import { NextResponse, type NextRequest } from "next/server";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { enPeru, leerUbicacion, tipoDeLink } from "@/lib/horario";
import { ipDe, limiteMemoria, mismoOrigen, respuestaError } from "@/lib/api";

export const dynamic = "force-dynamic";

// Para el Perfil del dueño:
//   ?link=…        lee un link de Google Maps (también los cortos maps.app.goo.gl) y devuelve el punto
//   ?lat=…&lng=…   busca la dirección de un punto
// En ambos casos devuelve { lat, lng, direccion, ciudad }. Solo para usuarios con sesión.

const AGENTE = "PedidoMayor/1.0 (+https://pedidomayor.vercel.app)";

async function abrirLinkCorto(link: string): Promise<string | null> {
  let actual = link;
  for (let i = 0; i < 4; i++) {
    const tipo = tipoDeLink(actual);
    if (tipo === "google") return actual;
    if (tipo !== "corto") return null; // solo seguimos links de Google
    const r = await fetch(actual, { redirect: "manual", headers: { "User-Agent": AGENTE }, signal: AbortSignal.timeout(6000) });
    const destino = r.headers.get("location");
    if (!destino) return null;
    actual = new URL(destino, actual).toString();
  }
  return null;
}

type Direccion = { road?: string; pedestrian?: string; footway?: string; square?: string; amenity?: string; shop?: string; house_number?: string; neighbourhood?: string; suburb?: string; quarter?: string; city?: string; town?: string; village?: string; county?: string; state?: string };

// Dirección de un punto con OpenStreetMap (Nominatim): gratis, sin claves
async function buscarDireccion(lat: number, lng: number) {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=jsonv2&accept-language=es&zoom=18&addressdetails=1`;
    const r = await fetch(url, { headers: { "User-Agent": AGENTE }, signal: AbortSignal.timeout(6000) });
    if (!r.ok) return { direccion: "", ciudad: "" };
    const d = ((await r.json()) as { address?: Direccion }).address ?? {};
    const calle = [d.road ?? d.pedestrian ?? d.square ?? d.footway ?? d.shop ?? d.amenity, d.house_number].filter(Boolean).join(" ");
    const zona = d.neighbourhood ?? d.quarter ?? d.suburb;
    return {
      direccion: [calle, zona].filter(Boolean).join(", ").slice(0, 120),
      ciudad: (d.city ?? d.town ?? d.village ?? d.county ?? "").slice(0, 40),
    };
  } catch {
    return { direccion: "", ciudad: "" };
  }
}

export async function GET(req: NextRequest) {
  if (!mismoOrigen(req)) return respuestaError("No permitido.", 403);
  if (!limiteMemoria(`ubicacion:${ipDe(req)}`, 60, 10 * 60_000)) return respuestaError("Demasiados intentos. Espera unos minutos.", 429);
  const supabase = await crearClienteServidor();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Entra a tu cuenta." }, { status: 401 });
  // Límite por usuario (lo cuenta la base: 30 cada 10 minutos)
  const { error: limite } = await supabase.rpc("limite_api", { p_accion: "ubicacion" });
  if (limite) return respuestaError("Demasiados intentos. Espera unos minutos.", 429);

  const q = req.nextUrl.searchParams;
  let punto: { lat: number; lng: number } | null = null;

  const link = q.get("link");
  if (link) {
    if (link.length > 2000) return NextResponse.json({ error: "Link muy largo." }, { status: 400 });
    punto = leerUbicacion(link);
    if (!punto && tipoDeLink(link)) {
      const completo = await abrirLinkCorto(link).catch(() => null);
      if (completo) punto = leerUbicacion(completo);
    }
    if (!punto) return NextResponse.json({ error: "No encontramos la ubicación en ese link." }, { status: 422 });
  } else {
    const lat = Number(q.get("lat"));
    const lng = Number(q.get("lng"));
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || !enPeru(lat, lng)) return NextResponse.json({ error: "Ese punto no está en el Perú." }, { status: 422 });
    punto = { lat: Math.round(lat * 1e6) / 1e6, lng: Math.round(lng * 1e6) / 1e6 };
  }

  const datos = await buscarDireccion(punto.lat, punto.lng);
  return NextResponse.json({ ...punto, ...datos }, { headers: { "Cache-Control": "no-store" } });
}
