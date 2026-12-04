import type { NextConfig } from "next";

// Cabeceras de seguridad para todas las páginas
const seguridad = [
  { key: "X-Frame-Options", value: "DENY" }, // nadie puede meter la app dentro de otra página (clickjacking)
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self), payment=(), usb=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  {
    key: "Content-Security-Policy",
    value: ["frame-ancestors 'none'", "base-uri 'self'", "form-action 'self'", "object-src 'none'"].join("; "),
  },
];

const SUPABASE = process.env.NEXT_PUBLIC_SUPABASE_URL;

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Fotos de productos por nuestro dominio: Vercel las guarda en su caché (30 días) y no se
  // gasta la transferencia gratis de Supabase en cada visita. Los nombres son únicos (UUID).
  async rewrites() {
    return SUPABASE ? [{ source: "/fotos/:ruta*", destination: `${SUPABASE}/storage/v1/object/public/fotos/:ruta*` }] : [];
  },
  async headers() {
    return [
      { source: "/:path*", headers: seguridad },
      {
        source: "/fotos/:ruta*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=604800, immutable" },
          { key: "Vercel-CDN-Cache-Control", value: "max-age=2592000" },
        ],
      },
      // El service worker siempre se revisa en la red (para que los cambios lleguen rápido)
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }, { key: "Content-Type", value: "application/javascript; charset=utf-8" }] },
      // El panel tiene datos privados: que el navegador no lo guarde en caché
      { source: "/panel/:path*", headers: [{ key: "Cache-Control", value: "private, no-store, max-age=0" }] },
      { source: "/panel", headers: [{ key: "Cache-Control", value: "private, no-store, max-age=0" }] },
    ];
  },
};

export default nextConfig;
