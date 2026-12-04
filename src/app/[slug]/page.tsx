import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Catalogo from "@/components/Catalogo";
import { obtenerTienda } from "@/lib/obtenerTienda";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const tienda = await obtenerTienda((await params).slug);
  if (!tienda) return {};
  return { title: `${tienda.nombre} · PedidoMayor`, description: tienda.descripcion, ...(tienda.pausada ? { robots: { index: false } } : {}) };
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
