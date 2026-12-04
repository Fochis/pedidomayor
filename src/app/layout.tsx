import type { Metadata, Viewport } from "next";
import { Archivo, Figtree } from "next/font/google";
import "./globals.css";

const archivo = Archivo({ variable: "--font-archivo", subsets: ["latin"], weight: ["800"] });
const figtree = Figtree({ variable: "--font-figtree", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "PedidoMayor",
  description: "Catálogo mayorista con pedidos por WhatsApp para negocios de todo el Perú.",
};

export const viewport: Viewport = { themeColor: "#b0124f" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es">
      <body className={`${archivo.variable} ${figtree.variable} antialiased`}>{children}</body>
    </html>
  );
}
