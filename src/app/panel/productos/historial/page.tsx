import Link from "next/link";
import { exigirTienda } from "@/lib/miTienda";
import type { FilaMovimiento } from "@/lib/db";
import { fechaCorta, numero } from "@/lib/formato";

export const metadata = { title: "Historial de stock · PedidoMayor" };

const MOTIVOS: Record<FilaMovimiento["motivo"], string> = {
  pedido: "Pedido",
  cancelado: "Pedido cancelado",
  cancelado_solo: "Cancelado solo (sin pago)",
  reabierto: "Pedido reabierto",
  pagado: "Pedido pagado",
  ajuste: "Ajuste a mano",
};

const UUID = /^[0-9a-f-]{36}$/;

// Fase 33: cada cambio de stock queda anotado (lo escribe la base; aquí solo se lee)
export default async function HistorialStock({ searchParams }: { searchParams: Promise<{ producto?: string }> }) {
  const filtro = (await searchParams).producto ?? "";
  const { supabase, tienda } = await exigirTienda();
  let consulta = supabase.from("stock_movimientos").select("*").eq("tienda_id", tienda.id);
  if (UUID.test(filtro)) consulta = consulta.eq("producto_id", filtro);
  const { data } = await consulta.order("creado", { ascending: false }).limit(300).returns<FilaMovimiento[]>();
  const movimientos = data ?? [];
  const nombreFiltro = UUID.test(filtro) ? movimientos[0]?.producto : undefined;

  return (
    <div className="contenedor space-y-6 py-6 lg:py-10">
      <div>
        <Link href="/panel/productos" className="text-sm font-semibold text-mag">← Productos y stock</Link>
        <h1 className="mt-1 font-display text-2xl font-extrabold sm:text-3xl">Historial de stock</h1>
        <p className="mt-1 max-w-2xl text-sm text-suave">
          Cada vez que cambia el stock queda anotado aquí: por un pedido, una cancelación o un ajuste a mano, y quién lo hizo.
          Se guardan los últimos 180 días.
        </p>
      </div>

      {UUID.test(filtro) && (
        <p className="flex flex-wrap items-center gap-2 text-sm">
          Solo <b>{nombreFiltro ?? "este producto"}</b>
          <Link href="/panel/productos/historial" className="font-semibold text-mag">Ver todos</Link>
        </p>
      )}

      {movimientos.length === 0 ? (
        <div className="tarjeta py-10 text-center">
          <p className="text-4xl" aria-hidden="true">📜</p>
          <p className="mt-2 font-semibold">Todavía no hay movimientos</p>
          <p className="mt-1 text-sm text-suave">Aparecerán cuando llegue un pedido o cambies el stock de un producto.</p>
        </div>
      ) : (
        <ul className="tarjeta divide-y divide-linea p-0">
          {movimientos.map((m) => (
            <li key={m.id} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 px-4 py-3 text-sm">
              <div className="min-w-0">
                <Link href={m.producto_id ? `/panel/productos/historial?producto=${m.producto_id}` : "#"} className="font-semibold hover:text-mag">
                  {m.producto}
                </Link>
                {m.variante && <span className="ml-1 rounded-md bg-crema px-1.5 py-0.5 text-xs font-semibold">{m.variante}</span>}
                <p className="text-xs text-suave">
                  {MOTIVOS[m.motivo]}
                  {m.pedido && (
                    <>
                      {" "}
                      <Link href={`/panel/pedidos?q=${m.pedido}`} className="font-mono font-semibold text-mag">#{m.pedido}</Link>
                    </>
                  )}
                  {m.motivo === "ajuste" && (m.usuario_nombre ? ` · ${m.usuario_nombre}` : "")}
                  {" · "}
                  <span suppressHydrationWarning>{fechaCorta(m.creado)}</span>
                </p>
              </div>
              <div className="flex items-center gap-3 text-right">
                <span className={`font-display text-lg font-extrabold ${m.cambio < 0 ? "text-mag-oscuro" : "text-verde"}`}>
                  {m.cambio > 0 ? "+" : ""}{numero(m.cambio)}
                </span>
                <span className="whitespace-nowrap text-xs text-suave">
                  {m.antes === null ? "sin control" : numero(m.antes)} → <b className="text-ink">{m.despues === null ? "sin control" : numero(m.despues)}</b>
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
      {movimientos.length === 300 && <p className="text-center text-xs text-suave">Se muestran los últimos 300 movimientos.</p>}
    </div>
  );
}
