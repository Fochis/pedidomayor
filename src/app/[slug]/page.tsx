import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Catalogo from "@/components/Catalogo";
import { obtenerTienda } from "@/lib/obtenerTienda";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const tienda = await obtenerTienda((await params).slug);
  return tienda ? { title: `${tienda.nombre} · PedidoMayor`, description: tienda.descripcion } : {};
}

export default async function PaginaTienda({ params }: Props) {
  const tienda = await obtenerTienda((await params).slug);
  if (!tienda) notFound();
  return <Catalogo tienda={tienda} />;
}
