import { ESTADOS, type EstadoPedido, type FilaProducto } from "@/lib/db";
import { numero } from "@/lib/formato";

type ConStock = Pick<FilaProducto, "stock" | "stock_minimo">;

export function nivelStock(p: ConStock) {
  if (p.stock === null) return "libre" as const;
  if (p.stock === 0) return "agotado" as const;
  if (p.stock <= p.stock_minimo) return "bajo" as const;
  return "ok" as const;
}

export function EtiquetaStock({ p }: { p: ConStock }) {
  const n = nivelStock(p);
  if (n === "libre") return <span className="whitespace-nowrap rounded-full bg-crema px-2 py-0.5 text-xs font-semibold text-suave">Sin control</span>;
  const estilo = { agotado: "bg-mag text-white", bajo: "bg-corn-claro text-cafe", ok: "bg-verde-claro text-verde" }[n];
  const texto = n === "agotado" ? "Agotado" : `${numero(p.stock!)} und.`;
  return <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-bold ${estilo}`}>{texto}{n === "bajo" && " · bajo"}</span>;
}

export function EtiquetaEstado({ estado }: { estado: EstadoPedido }) {
  const e = ESTADOS.find((x) => x.valor === estado)!;
  return <span className={`whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-bold ${e.clase}`}>{e.texto}</span>;
}
