import { NextResponse, type NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { ipDe, limiteMemoria, mismoOrigen, respuestaError } from "@/lib/api";

export const dynamic = "force-dynamic";

// El catálogo público está en caché 60 s. Cuando el dueño (o su ayudante) guarda cambios,
// el panel llama aquí para que su catálogo se actualice al momento.
// El administrador puede pedirlo para cualquier tienda (al pausarla o reactivarla).
export async function POST(req: NextRequest) {
  if (!mismoOrigen(req)) return respuestaError("No permitido.", 403);
  if (!limiteMemoria(`refrescar:${ipDe(req)}`, 240, 10 * 60_000)) return respuestaError("Demasiados intentos.", 429);
  const supabase = await crearClienteServidor();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Entra a tu cuenta." }, { status: 401 });
  const { error: limite } = await supabase.rpc("limite_api", { p_accion: "refrescar" });
  if (limite) return respuestaError("Demasiados intentos.", 429);

  const pedido = (await req.json().catch(() => ({}))) as { slug?: unknown };
  let slug: string | null = null;

  if (typeof pedido.slug === "string" && /^[a-z0-9-]{2,60}$/.test(pedido.slug)) {
    const { data: esAdmin } = await supabase.rpc("pm_es_admin");
    if (esAdmin) slug = pedido.slug;
  }
  if (!slug) {
    const { data: propia } = await supabase.from("tiendas").select("slug").eq("dueno", user.id).maybeSingle();
    slug = propia?.slug ?? null;
  }
  if (!slug) {
    const { data: miembro } = await supabase.from("miembros").select("tienda_id").eq("usuario", user.id).maybeSingle();
    if (miembro) {
      const { data: t } = await supabase.from("tiendas").select("slug").eq("id", miembro.tienda_id).maybeSingle();
      slug = t?.slug ?? null;
    }
  }
  if (!slug) return NextResponse.json({ error: "No tienes tienda." }, { status: 404 });

  revalidatePath(`/${slug}`);
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
