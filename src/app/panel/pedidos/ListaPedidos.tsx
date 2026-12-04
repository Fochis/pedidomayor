"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { crearClienteNavegador } from "@/lib/supabase/cliente";
import { ESTADOS, type EstadoPedido, type FilaPedido } from "@/lib/db";
import { soles } from "@/lib/pedido";
import { fechaCorta, hace, solesCorto } from "@/lib/formato";
import Aviso, { useAviso } from "../Aviso";
import { EtiquetaEstado } from "../etiquetas";

const SIGUIENTE: Partial<Record<EstadoPedido, { estado: EstadoPedido; texto: string }>> = {
  nuevo: { estado: "pagado", texto: "Marcar como pagado" },
  pagado: { estado: "enviado", texto: "Marcar como enviado" },
  enviado: { estado: "entregado", texto: "Marcar como entregado" },
};

const MENSAJE: Partial<Record<EstadoPedido, string>> = {
  pagado: "ya recibimos tu pago ✅. Estamos preparando tu paquete.",
  enviado: "tu paquete ya fue enviado 📦. Te avisamos cuando llegue a la agencia.",
  entregado: "tu pedido ya está en la agencia para que lo recojas con tu DNI. ¡Gracias por tu compra! 🙌",
};

export default function ListaPedidos({ pedidos, tienda }: { pedidos: FilaPedido[]; tienda: string }) {
  const router = useRouter();
  const [filtro, setFiltro] = useState<EstadoPedido | "todos">("todos");
  const [busqueda, setBusqueda] = useState("");
  const [abierto, setAbierto] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const { aviso, mostrar } = useAviso();

  const cuenta = (e: EstadoPedido) => pedidos.filter((p) => p.estado === e).length;
  const q = busqueda.trim().toLowerCase();
  const lista = pedidos.filter(
    (p) =>
      (filtro === "todos" || p.estado === filtro) &&
      (!q || p.codigo.toLowerCase().includes(q) || p.cliente_nombre.toLowerCase().includes(q) || p.ciudad.toLowerCase().includes(q)),
  );

  async function cambiar(p: FilaPedido, estado: EstadoPedido) {
    if (estado === "cancelado" && !confirm(`¿Cancelar el pedido ${p.codigo}? Si ya estaba pagado, el stock vuelve al almacén.`)) return;
    setOcupado(p.id);
    const { error } = await crearClienteNavegador().from("pedidos").update({ estado }).eq("id", p.id);
    setOcupado(null);
    if (error) return mostrar("No se pudo cambiar el estado");
    mostrar(`Pedido ${p.codigo}: ${ESTADOS.find((e) => e.valor === estado)!.texto.toLowerCase()}`);
    router.refresh();
  }

  function linkCliente(p: FilaPedido) {
    const nombre = p.cliente_nombre.split(" ")[0];
    const extra = MENSAJE[p.estado];
    const texto = extra
      ? `Hola ${nombre}, te escribe ${tienda}. Sobre tu pedido N.° ${p.codigo}: ${extra}`
      : `Hola ${nombre}, te escribe ${tienda} por tu pedido N.° ${p.codigo} de ${soles(Number(p.total))}.`;
    return `https://wa.me/51${p.cliente_celular.replace(/\D/g, "")}?text=${encodeURIComponent(texto)}`;
  }

  return (
    <div className="contenedor space-y-6 py-6 lg:py-10">
      <div>
        <p className="text-sm font-semibold text-suave">Ventas</p>
        <h1 className="font-display text-2xl font-extrabold sm:text-3xl">Pedidos</h1>
        <p className="mt-1 max-w-2xl text-sm text-suave">
          Aquí llegan los pedidos que tus clientes envían desde tu catálogo. Cuando confirmes el pago por WhatsApp, márcalo como <b>pagado</b>: el stock se descuenta solo. Si un pedido no te llegó por WhatsApp, puede que el cliente no lo haya enviado: cancélalo.
        </p>
      </div>

      <div className="tarjeta space-y-3">
        <input
          type="search"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder="Buscar por código, cliente o ciudad…"
          aria-label="Buscar pedido"
          className="h-11 w-full rounded-xl border border-linea bg-white px-3"
        />
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por estado">
          {[{ valor: "todos" as const, texto: "Todos", n: pedidos.length }, ...ESTADOS.map((e) => ({ valor: e.valor, texto: e.texto, n: cuenta(e.valor) }))].map((f) => (
            <button
              key={f.valor}
              onClick={() => setFiltro(f.valor)}
              aria-pressed={filtro === f.valor}
              className={`h-9 rounded-full border px-3 text-sm font-semibold ${filtro === f.valor ? "border-mag bg-mag text-white" : "border-linea bg-white text-ink"}`}
            >
              {f.texto} <span className="opacity-70">{f.n}</span>
            </button>
          ))}
        </div>
      </div>

      {pedidos.length === 0 ? (
        <div className="tarjeta py-10 text-center">
          <p className="text-4xl" aria-hidden="true">🧾</p>
          <p className="mt-2 font-semibold">Todavía no tienes pedidos</p>
          <p className="mt-1 text-sm text-suave">Comparte el link de tu catálogo por WhatsApp o Facebook. Cada pedido que te envíen aparecerá aquí.</p>
        </div>
      ) : lista.length === 0 ? (
        <p className="tarjeta py-8 text-center text-suave">No hay pedidos con ese filtro.</p>
      ) : (
        <ul className="grid gap-3 xl:grid-cols-2">
          {lista.map((p) => {
            const sig = SIGUIENTE[p.estado];
            const ver = abierto === p.id;
            return (
              <li key={p.id} className={`tarjeta ${p.estado === "nuevo" ? "ring-2 ring-corn" : ""}`}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-bold">#{p.codigo}</span>
                      <EtiquetaEstado estado={p.estado} />
                    </div>
                    <p className="mt-1 truncate font-semibold">{p.cliente_nombre}</p>
                    <p className="text-sm text-suave">
                      {p.ciudad} · {p.agencia} · {p.pago}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-display text-xl font-extrabold">{solesCorto(Number(p.total))}</p>
                    <p className="text-xs text-suave" title={fechaCorta(p.creado)} suppressHydrationWarning>{p.unidades} und. · {hace(p.creado)}</p>
                  </div>
                </div>

                {p.estado === "nuevo" && Date.now() - new Date(p.creado).getTime() > 2 * 86_400_000 && (
                  <p className="mt-2 rounded-lg bg-corn-claro px-3 py-2 text-xs text-cafe" suppressHydrationWarning>
                    ⏳ Lleva más de 2 días sin confirmarse. Si no te llegó su WhatsApp, puede que el cliente no lo haya enviado: escríbele o cancélalo.
                  </p>
                )}
                <button className="mt-2 text-sm font-semibold text-mag" onClick={() => setAbierto(ver ? null : p.id)} aria-expanded={ver}>
                  {ver ? "Ocultar detalle" : `Ver detalle (${p.items.length} ${p.items.length === 1 ? "línea" : "líneas"})`}
                </button>
                {ver && (
                  <div className="mt-2 rounded-xl bg-crema p-3 text-sm">
                    <ul className="space-y-1">
                      {p.items.map((it) => (
                        <li key={`${it.producto_id}~${it.variante_id ?? ""}`} className="flex justify-between gap-3">
                          <span>
                            {it.cantidad} × {it.nombre}
                            {it.variante && <span className="ml-1 rounded-md bg-white px-1.5 py-0.5 text-xs font-semibold">{it.variante}</span>}
                            {it.por_mayor && <span className="ml-1 text-xs font-semibold text-verde">por mayor</span>}
                          </span>
                          <span className="whitespace-nowrap font-semibold">{soles(Number(it.subtotal))}</span>
                        </li>
                      ))}
                    </ul>
                    <p className="mt-2 border-t border-linea pt-2 text-suave" suppressHydrationWarning>
                      Celular: {p.cliente_celular.replace(/(\d{3})(\d{3})(\d{3})/, "$1 $2 $3")} · {fechaCorta(p.creado)}
                      {Number(p.ahorro) > 0 && <> · Ahorro del cliente: {soles(Number(p.ahorro))}</>}
                    </p>
                  </div>
                )}

                <div className="mt-3 flex flex-wrap gap-2">
                  {sig && (
                    <button className="btn-principal h-10 px-4 text-sm" disabled={ocupado === p.id} onClick={() => cambiar(p, sig.estado)}>
                      {sig.texto}
                    </button>
                  )}
                  <a className="flex h-10 items-center rounded-xl bg-wa px-4 text-sm font-semibold text-white" href={linkCliente(p)} target="_blank" rel="noreferrer">
                    Escribir al cliente
                  </a>
                  {p.estado !== "cancelado" && p.estado !== "entregado" && (
                    <button className="h-10 rounded-xl px-3 text-sm font-semibold text-suave hover:bg-crema" disabled={ocupado === p.id} onClick={() => cambiar(p, "cancelado")}>
                      Cancelar
                    </button>
                  )}
                  {p.estado === "cancelado" && (
                    <button className="h-10 rounded-xl px-3 text-sm font-semibold text-suave hover:bg-crema" disabled={ocupado === p.id} onClick={() => cambiar(p, "nuevo")}>
                      Reabrir
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <Aviso texto={aviso} />
    </div>
  );
}
