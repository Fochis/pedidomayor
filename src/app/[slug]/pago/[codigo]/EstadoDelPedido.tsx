import { fechaCorta } from "@/lib/formato";
import { soles } from "@/lib/pedido";
import { pasosDelPedido, type Seguimiento } from "@/lib/seguimiento";

// Fase 34: estado del pedido para el cliente (pasos, guía y detalle)
export default function EstadoDelPedido({ pedido, whatsapp }: { pedido: Seguimiento; whatsapp: string }) {
  const pasos = pasosDelPedido(pedido);
  const escribir = whatsapp
    ? `https://wa.me/${whatsapp}?text=${encodeURIComponent(`Hola, tengo una consulta sobre mi pedido N.° ${pedido.codigo}.`)}`
    : "";

  return (
    <div className="space-y-4">
      <section className="tarjeta">
        <p className="text-sm text-suave" suppressHydrationWarning>Pedido del {fechaCorta(pedido.creado)}</p>
        <div className="flex items-baseline justify-between gap-3">
          <p className="font-mono text-lg font-bold">N.° {pedido.codigo}</p>
          <p className="font-display text-2xl font-extrabold">{soles(Number(pedido.total))}</p>
        </div>
        <p className="text-sm text-suave">
          {pedido.unidades} unidades · pago por {pedido.pago} · envío a {pedido.ciudad} por {pedido.agencia}
        </p>
      </section>

      {pedido.estado === "cancelado" ? (
        <section className="tarjeta space-y-2 border-2 border-mag/30 text-center">
          <p className="text-4xl" aria-hidden="true">✖️</p>
          <p className="font-display text-lg font-extrabold">Pedido cancelado</p>
          <p className="text-sm text-suave">
            {pedido.cancelado_solo
              ? "Se canceló porque no se confirmó el pago a tiempo, y sus unidades volvieron al catálogo."
              : "La tienda canceló este pedido."}{" "}
            Si ya pagaste o quieres retomarlo, escríbele a la tienda por WhatsApp.
          </p>
        </section>
      ) : (
        <section className="tarjeta">
          <h2 className="font-display text-lg font-extrabold">¿En qué va mi pedido?</h2>
          <ol className="mt-3 space-y-0">
            {pasos.map((paso, n) => (
              <li key={paso.titulo} className="relative flex gap-3 pb-4 last:pb-0">
                {n < pasos.length - 1 && (
                  <span className={`absolute left-[13px] top-7 h-[calc(100%-1.5rem)] w-0.5 ${pasos[n + 1].hecho ? "bg-verde" : "bg-linea"}`} aria-hidden="true" />
                )}
                <span
                  className={`relative z-10 grid h-7 w-7 shrink-0 place-items-center rounded-full text-sm font-bold ${
                    paso.hecho ? "bg-verde text-white" : "border-2 border-linea bg-white text-suave"
                  } ${paso.actual ? "ring-4 ring-verde/20" : ""}`}
                  aria-hidden="true"
                >
                  {paso.hecho ? "✓" : n + 1}
                </span>
                <div className={paso.hecho ? "" : "opacity-60"}>
                  <p className="font-semibold">
                    {paso.titulo}
                    {paso.actual && <span className="sr-only"> (paso actual)</span>}
                  </p>
                  {(paso.actual || !paso.hecho) && <p className="text-sm text-suave">{paso.detalle}</p>}
                  {paso.actual && pedido.guia && (pedido.estado === "enviado" || pedido.estado === "entregado") && (
                    <p className="mt-2 rounded-xl bg-crema p-3 text-sm">
                      N.° de guía u orden de {pedido.agencia}: <b className="font-mono">{pedido.guia}</b>
                      <span className="block text-xs text-suave">La clave para recoger te la envía la tienda por WhatsApp.</span>
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ol>
          {pedido.estado === "nuevo" && pedido.cancela_el && (
            <p className="mt-3 rounded-xl bg-corn-claro p-3 text-xs text-cafe" suppressHydrationWarning>
              ⏳ Si el pago no se confirma, el pedido se cancela solo a partir del {fechaCorta(pedido.cancela_el)}. Sube tu comprobante para que la tienda lo revise.
            </p>
          )}
        </section>
      )}

      <details className="tarjeta">
        <summary className="cursor-pointer font-semibold">Lo que pediste ({pedido.items.length} {pedido.items.length === 1 ? "producto" : "productos"})</summary>
        <ul className="mt-3 space-y-2 text-sm">
          {pedido.items.map((it, n) => (
            <li key={n} className="flex justify-between gap-3">
              <span className="min-w-0">
                {it.cantidad} × {it.nombre}
                {it.variante && <span className="ml-1 rounded-md bg-crema px-1.5 py-0.5 text-xs font-semibold">{it.variante}</span>}
                {it.pidio != null && (
                  <span className="block text-xs text-mag-oscuro">
                    Pediste {it.pidio}, {it.cantidad === 0 ? "pero ya no quedaba" : `solo quedaban ${it.cantidad}`}.
                  </span>
                )}
              </span>
              <span className="whitespace-nowrap font-semibold">{soles(Number(it.subtotal))}</span>
            </li>
          ))}
        </ul>
        {Number(pedido.ahorro) > 0 && <p className="mt-3 text-sm text-verde">Ahorraste {soles(Number(pedido.ahorro))} por comprar por mayor.</p>}
      </details>

      {escribir && (
        <a href={escribir} target="_blank" rel="noopener noreferrer" className="btn-whatsapp w-full">Escribir a la tienda por WhatsApp</a>
      )}
    </div>
  );
}
