import type { NextConfig } from "next";

// Qué puede cargar la página (CSP): solo nuestro propio código, Supabase (datos y fotos)
// y el mapa de OpenStreetMap. Si alguien lograra meter un script de otro sitio, el navegador lo bloquea.
// ('unsafe-inline' lo necesita Next.js para sus scripts internos; 'unsafe-eval' solo en desarrollo)
const desarrollo = process.env.NODE_ENV !== "production";
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${desarrollo ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://*.supabase.co",
  "font-src 'self' data:",
  `connect-src 'self' https://*.supabase.co wss://*.supabase.co${desarrollo ? " ws:" : ""}`,
  "frame-src https://www.openstreetmap.org",
  "worker-src 'self'",
  "manifest-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ");

// Cabeceras de seguridad para todas las páginas
const seguridad = [
  { key: "X-Frame-Options", value: "DENY" }, // nadie puede meter la app dentro de otra página (clickjacking)
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self), payment=(), usb=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Content-Security-Policy", value: csp },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [
      { source: "/:path*", headers: seguridad },
      // CORS: no damos "Access-Control-Allow-Origin" a nadie, así otras webs no pueden leer
      // nuestras rutas /api desde el navegador. CORP impide que las incrusten.
      { source: "/api/:path*", headers: [{ key: "Cross-Origin-Resource-Policy", value: "same-origin" }, { key: "Cache-Control", value: "no-store" }] },
      // El service worker siempre se revisa en la red (para que los cambios lleguen rápido)
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }, { key: "Content-Type", value: "application/javascript; charset=utf-8" }] },
      // El panel tiene datos privados: que el navegador no lo guarde en caché
      { source: "/panel/:path*", headers: [{ key: "Cache-Control", value: "private, no-store, max-age=0" }] },
      { source: "/panel", headers: [{ key: "Cache-Control", value: "private, no-store, max-age=0" }] },
    ];
  },
};

export default nextConfig;
