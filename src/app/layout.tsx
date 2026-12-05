import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import "./globals.css";
import RegistrarSW from "@/components/RegistrarSW";
import VigilarErrores from "@/components/VigilarErrores";

const geist = Geist({ variable: "--font-geist", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "PedidoMayor",
  description: "Catálogo mayorista con pedidos por WhatsApp para negocios de todo el Perú.",
  applicationName: "PedidoMayor",
  icons: { apple: "/iconos/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "PedidoMayor", statusBarStyle: "default" },
};

export const viewport: Viewport = { themeColor: "#b0124f" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es">
      <body className={`${geist.variable} antialiased`}>
        {children}
        <RegistrarSW />
        <VigilarErrores />
      </body>
    </html>
  );
}
