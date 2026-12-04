import { createClient } from "@supabase/supabase-js";

// Chequeo de salud: Vercel lo llama una vez al día (vercel.json → crons).
// Hace una consulta mínima a Supabase para que el proyecto gratuito no se pause por inactividad.
export const dynamic = "force-dynamic";

export async function GET() {
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false },
  });
  const { error } = await supabase.from("tiendas").select("id", { count: "exact", head: true });
  return Response.json(
    { ok: !error, hora: new Date().toISOString() },
    { status: error ? 503 : 200, headers: { "Cache-Control": "no-store" } },
  );
}
