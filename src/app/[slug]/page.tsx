import { notFound } from "next/navigation";
import type { Metadata, Viewport } from "next";
import Catalogo from "@/components/Catalogo";
import { obtenerTienda } from "@/lib/obtenerTienda";

type Props = { params: Promise<{ slug: string }> };

// El catálogo se guarda en caché 60 segundos: muchos clientes pueden entrar a la vez sin
// consultar la base de datos en cada visita. Cuando el dueño guarda cambios en su panel,
// se actualiza al momento (ver /api/refrescar).
export const revalidate = 60;
export async function generateStaticParams() {
  return [];
}

export async function generateViewport({ params }: Props): Promise<Viewport> {
  const tienda = await obtenerTienda((await params).slug);
  return { themeColor: tienda?.tema?.principal ?? "#b0124f" };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const tienda = await obtenerTienda((await params).slug);
  if (!tienda) return {};
  const slug = (await params).slug;
  return {
    title: `${tienda.nombre} · PedidoMayor`,
    description: tienda.descripcion,
    ...(tienda.pausada
      ? { robots: { index: false } }
      : {
          manifest: `/${slug}/manifest.webmanifest`,
          icons: { apple: `/${slug}/icono/192` },
          appleWebApp: { capable: true, title: tienda.nombre, statusBarStyle: "default" },
        }),
  };
}

export default async function PaginaTienda({ params }: Props) {
  const tienda = await obtenerTienda((await params).slug);
  if (!tienda) notFound();
  if (tienda.pausada) {
    return (
      <main className="grid min-h-dvh place-items-center bg-crema p-6 text-center">
        <div className="max-w-sm space-y-2">
          <p className="text-4xl" aria-hidden="true">⏸️</p>
          <h1 className="font-display text-2xl font-extrabold">{tienda.nombre}</h1>
          <p className="text-suave">Este catálogo no está disponible por ahora. Si ya hiciste un pedido, escríbele a la tienda por WhatsApp.</p>
        </div>
      </main>
    );
  }
  return <Catalogo tienda={tienda} />;
}
