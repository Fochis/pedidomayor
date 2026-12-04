import type { MetadataRoute } from "next";

// App instalable del dueño del negocio (abre su panel). Cada catálogo tiene la suya: /[slug]/manifest.webmanifest
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/panel",
    name: "PedidoMayor",
    short_name: "PedidoMayor",
    description: "Tu catálogo mayorista y tus pedidos por WhatsApp.",
    lang: "es-PE",
    start_url: "/panel",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#fbf7f2",
    theme_color: "#b0124f",
    icons: [
      { src: "/iconos/icono-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/iconos/icono-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/iconos/maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/iconos/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
