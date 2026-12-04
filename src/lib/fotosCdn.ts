// Las fotos públicas se sirven por /fotos/… (Vercel las guarda en su caché cerca del cliente),
// así no se gasta la transferencia gratis de Supabase en cada visita. Ver next.config.ts.
const BASE_FOTOS = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/fotos/`;

export function fotoPorCdn(url?: string) {
  return url?.startsWith(BASE_FOTOS) ? `/fotos/${url.slice(BASE_FOTOS.length)}` : url;
}
