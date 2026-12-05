"use client";

import { refrescarCatalogo } from "@/lib/refrescarCatalogo";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { crearClienteNavegador } from "@/lib/supabase/cliente";
import { ESTADOS, type EstadoPedido, type FilaPedido } from "@/lib/db";
import { soles } from "@/lib/pedido";
import { fechaCorta, hace, solesCorto } from "@/lib/formato";
import Aviso, { useAviso } from "../Aviso";
import { EtiquetaEstado } from "../etiquetas";
import { SITIO } from "@/lib/sitio";
import ExportarPedidos from "./ExportarPedidos";

const SIGUIENTE: Partial<Record<EstadoPedido, { estado: EstadoPedido; texto: string }>> = {
  nuevo: { estado: "pagado", texto: "Marcar como pagado" },
  pagado: { estado: "enviado", texto: "Marcar como enviado" },
  enviado: { estado: "entregado", texto: "Marcar como entregado" },
};

// Datos de la guía para el mensaje al cliente
// Fecha y hora (en Perú) en que la base cancela un pedido sin pagar (la tarea corre cada hora, al minuto 15)
function fechaCancelacion(creado: string, dias: number) {
  return new Date(new Date(creado).getTime() + dias * 86_400_000).toLocaleString("es-PE", {
    weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "America/Lima",
  });
}

function textoGuia(p: FilaPedido) {
  if (!p.guia) return "";
  return ` N.° de guía/orden de ${p.agencia}: ${p.guia}.` + (p.guia_clave ? ` Clave de recojo: ${p.guia_clave}.` : "");
}

function mensajeEstado(p: FilaPedido): string | undefined {
  if (p.estado === "pagado") return "ya recibimos tu pago ✅. Estamos preparando tu paquete.";
  if (p.estado === "enviado")
    return `tu paquete ya fue enviado por ${p.agencia} 📦.${textoGuia(p)}${p.guia ? ` Puedes rastrearlo en la página de ${p.agencia}.` : ""} Te avisamos cuando llegue a la agencia.`;
  if (p.estado === "entregado")
    return `tu pedido ya está en ${p.agencia} para que lo recojas con tu DNI.${textoGuia(p)} ¡Gracias por tu compra! 🙌`;
}

export default function ListaPedidos({ pedidos, tienda, slug, tiendaId, diasCancelar = null, busquedaInicial = "" }: { pedidos: FilaPedido[]; tienda: string; slug: string; tiendaId: string; diasCancelar?: number | null; busquedaInicial?: string }) {
  const router = useRouter();
  const [filtro, setFiltro] = useState<EstadoPedido | "todos">("todos");
  const [busqueda, setBusqueda] = useState(busquedaInicial);
  const [abierto, setAbierto] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [comprobante, setComprobante] = useState<{ codigo: string; url: string } | null>(null);
  // Formulario de guía: pedido abierto y si al guardar también se marca como enviado
  const [guiaDe, setGuiaDe] = useState<{ id: string; marcarEnviado: boolean } | null>(null);
  const [guia, setGuia] = useState("");
  const [clave, setClave] = useState("");

  function abrirGuia(p: FilaPedido, marcarEnviado: boolean) {
    setGuiaDe({ id: p.id, marcarEnviado });
    setGuia(p.guia ?? "");
    setClave(p.guia_clave ?? "");
  }

  async function guardarGuia(p: FilaPedido, conGuia = true) {
    const cambios: { guia: string | null; guia_clave: string | null; estado?: EstadoPedido } = conGuia
      ? { guia: guia.trim().slice(0, 40) || null, guia_clave: clave.trim().slice(0, 20) || null }
      : { guia: p.guia ?? null, guia_clave: p.guia_clave ?? null };
    if (guiaDe?.marcarEnviado) cambios.estado = "enviado";
    setOcupado(p.id);
    const { error } = await crearClienteNavegador().from("pedidos").update(cambios).eq("id", p.id);
    setOcupado(null);
    if (error) return mostrar("No se pudo guardar la guía");
    setGuiaDe(null);
    mostrar(guiaDe?.marcarEnviado ? `Pedido ${p.codigo}: enviado. Avísale con «Escribir al cliente»` : "Guía guardada ✅");
    router.refresh();
    refrescarCatalogo();
  }
  useEffect(() => {
    if (!comprobante) return;
    const cerrar = (e: KeyboardEvent) => e.key === "Escape" && setComprobante(null);
    window.addEventListener("keydown", cerrar);
    return () => window.removeEventListener("keydown", cerrar);
  }, [comprobante]);
  const { aviso, mostrar } = useAviso();

  const cuenta = (e: EstadoPedido) => pedidos.filter((p) => p.estado === e).length;
  const q = busqueda.trim().toLowerCase();
  const qNum = q.replace(/\D/g, "");
  const lista = pedidos.filter(
    (p) =>
      (filtro === "todos" || p.estado === filtro) &&
      (!q || p.codigo.toLowerCase().includes(q) || p.cliente_nombre.toLowerCase().includes(q) || p.ciudad.toLowerCase().includes(q) || (p.guia ?? "").toLowerCase().includes(q) || (qNum.length >= 6 && p.cliente_celular.includes(qNum))),
  );

  async function cambiar(p: FilaPedido, estado: EstadoPedido) {
    if (estado === "cancelado" && !confirm(`¿Cancelar el pedido ${p.codigo}? Las unidades que tenía apartadas vuelven al stock.`)) return;
    setOcupado(p.id);
    const { error } = await crearClienteNavegador().from("pedidos").update({ estado }).eq("id", p.id);
    setOcupado(null);
    if (error) {
      const falta = error.message.match(/sin stock para reabrir: (.+)/)?.[1];
      return mostrar(falta ? `No se puede reabrir: ya no alcanza el stock de ${falta}` : "No se pudo cambiar el estado");
    }
    mostrar(`Pedido ${p.codigo}: ${ESTADOS.find((e) => e.valor === estado)!.texto.toLowerCase()}`);
    router.refresh();
    refrescarCatalogo();
  }

  async function verComprobante(p: FilaPedido) {
    if (!p.comprobante) return;
    setOcupado(p.id);
    const { data } = await crearClienteNavegador().storage.from("comprobantes").createSignedUrl(p.comprobante, 600);
    setOcupado(null);
    if (!data?.signedUrl) return mostrar("No se pudo abrir el comprobante");
    setComprobante({ codigo: p.codigo, url: data.signedUrl });
  }

  function linkCliente(p: FilaPedido) {
    const nombre = p.cliente_nombre.split(" ")[0];
    const extra = mensajeEstado(p);
    const enlace = `${SITIO}/${slug}/pago/${p.codigo}`;
    const texto = extra
      ? `Hola ${nombre}, te escribe ${tienda}. Sobre tu pedido N.° ${p.codigo}: ${extra}` +
        (p.estado !== "cancelado" ? ` Sigue tu pedido aquí: ${enlace}` : "")
      : `Hola ${nombre}, te escribe ${tienda} por tu pedido N.° ${p.codigo} de ${soles(Number(p.total))}.` +
        (p.estado === "nuevo" && !p.comprobante
          ? ` Cuando pagues, puedes subir la captura de tu pago aquí: ${enlace}`
          : p.estado !== "cancelado" ? ` Sigue tu pedido aquí: ${enlace}` : "");
    return `https://wa.me/51${p.cliente_celular.replace(/\D/g, "")}?text=${encodeURIComponent(texto)}`;
  }

  return (
    <div className="contenedor space-y-6 py-6 lg:py-10">
      <div>
        <p className="text-sm font-semibold text-suave">Ventas</p>
        <h1 className="font-display text-2xl font-extrabold sm:text-3xl">Pedidos</h1>
        <p className="mt-1 max-w-2xl text-sm text-suave">
          Aquí llegan los pedidos que tus clientes envían desde tu catálogo. Apenas llega un pedido, sus unidades quedan <b>apartadas</b> del stock para que nadie más las compre. Cuando confirmes el pago por WhatsApp, márcalo como <b>pagado</b>. Si un pedido no te llegó por WhatsApp o el cliente ya no lo quiere, <b>cancélalo</b> y las unidades vuelven al stock.
        </p>
      </div>

      {pedidos.length > 0 && (
        <div className="flex flex-wrap gap-2">
          <ExportarPedidos tiendaId={tiendaId} tienda={tienda} />
        </div>
      )}

      <div className="tarjeta space-y-3">
        <input
          type="search"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder="Buscar por código, cliente, celular, ciudad o guía…"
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
                      {p.comprobante && (
                        <span className="rounded-full bg-verde/10 px-2 py-0.5 text-xs font-semibold text-verde">🧾 Comprobante</span>
                      )}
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
                {p.estado === "nuevo" && !p.comprobante && diasCancelar != null && (
                  <p className="mt-2 text-xs text-suave" suppressHydrationWarning>
                    🕒 Si no lo marcas pagado, se cancelará solo a partir del {fechaCancelacion(p.creado, diasCancelar)} y su stock vuelve al catálogo.
                  </p>
                )}
                {p.estado === "cancelado" && p.cancelado_solo && (
                  <p className="mt-2 rounded-lg bg-crema px-3 py-2 text-xs text-suave">
                    🕒 Se canceló solo porque no se confirmó el pago a tiempo. Sus unidades volvieron al stock. Si el cliente pagó, toca <b>Reabrir</b>.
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
                            {it.pidio != null && (
                              <span className="ml-1 block text-xs font-semibold text-mag-oscuro">
                                ⚠️ Pidió {it.pidio}, {it.cantidad === 0 ? "pero ya no quedaba" : `solo quedaban ${it.cantidad}`}. Avísale al cliente.
                              </span>
                            )}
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

                {p.comprobante && p.estado === "nuevo" && (
                  <p className="mt-2 rounded-lg bg-verde/10 px-3 py-2 text-xs text-ink" suppressHydrationWarning>
                    🧾 El cliente subió su comprobante {p.comprobante_subido ? hace(p.comprobante_subido) : ""}. Revisa en tu Yape, Plin o banco que el dinero llegó y márcalo como pagado.
                  </p>
                )}
                {(p.estado === "enviado" || p.estado === "entregado") && guiaDe?.id !== p.id && (
                  <p className="mt-2 flex flex-wrap items-center gap-x-2 rounded-lg bg-crema px-3 py-2 text-sm">
                    {p.guia ? (
                      <>
                        <span>📦 {p.agencia} · guía <b className="font-mono">{p.guia}</b>{p.guia_clave && <> · clave <b className="font-mono">{p.guia_clave}</b></>}</span>
                        <button className="text-xs font-semibold text-mag" onClick={() => abrirGuia(p, false)}>Editar</button>
                      </>
                    ) : (
                      <button className="font-semibold text-mag" onClick={() => abrirGuia(p, false)}>+ Agregar N.° de guía de {p.agencia}</button>
                    )}
                  </p>
                )}
                {guiaDe?.id === p.id && (
                  <form
                    className="mt-3 space-y-3 rounded-xl border border-linea p-3"
                    onSubmit={(e) => { e.preventDefault(); guardarGuia(p); }}
                  >
                    <p className="text-sm font-semibold">
                      {guiaDe.marcarEnviado ? `¿Ya lo dejaste en ${p.agencia}? Anota la guía para tu cliente.` : `Guía de ${p.agencia}`}
                    </p>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="campo">
                        N.° de guía u orden
                        <input autoFocus maxLength={40} value={guia} onChange={(e) => setGuia(e.target.value)} placeholder="Ej.: 0123-4567890" />
                      </label>
                      <label className="campo">
                        Clave de recojo <span className="font-normal">(si te dieron)</span>
                        <input maxLength={20} value={clave} onChange={(e) => setClave(e.target.value)} placeholder="Ej.: 4821" />
                      </label>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button className="btn-principal h-10 px-4 text-sm" disabled={ocupado === p.id}>
                        {guiaDe.marcarEnviado ? "Guardar y marcar enviado" : "Guardar guía"}
                      </button>
                      {guiaDe.marcarEnviado && (
                        <button type="button" className="btn-secundario h-10 px-4 text-sm" disabled={ocupado === p.id} onClick={() => guardarGuia(p, false)}>
                          Marcar sin guía
                        </button>
                      )}
                      <button type="button" className="h-10 rounded-xl px-3 text-sm font-semibold text-suave hover:bg-crema" onClick={() => setGuiaDe(null)}>
                        Cancelar
                      </button>
                    </div>
                  </form>
                )}
                <div className="mt-3 flex flex-wrap gap-2">
                  {sig && guiaDe?.id !== p.id && (
                    <button
                      className="btn-principal h-10 px-4 text-sm"
                      disabled={ocupado === p.id}
                      onClick={() => (sig.estado === "enviado" ? abrirGuia(p, true) : cambiar(p, sig.estado))}
                    >
                      {sig.texto}
                    </button>
                  )}
                  <a className="flex h-10 items-center rounded-xl bg-wa px-4 text-sm font-semibold text-white" href={linkCliente(p)} target="_blank" rel="noreferrer">
                    Escribir al cliente
                  </a>
                  {p.comprobante && (
                    <button className="btn-secundario h-10 px-4 text-sm" disabled={ocupado === p.id} onClick={() => verComprobante(p)}>
                      Ver comprobante
                    </button>
                  )}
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
      {comprobante && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-ink/70 p-4" role="dialog" aria-modal="true" aria-label={`Comprobante del pedido ${comprobante.codigo}`} onClick={() => setComprobante(null)}>
          <div className="max-h-full w-full max-w-md overflow-auto rounded-2xl bg-white p-4" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-center justify-between gap-2">
              <p className="font-display font-extrabold">Comprobante · #{comprobante.codigo}</p>
              <button className="h-9 rounded-xl px-3 text-suave hover:bg-crema" onClick={() => setComprobante(null)} aria-label="Cerrar">✕</button>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={comprobante.url} alt={`Comprobante de pago del pedido ${comprobante.codigo}`} className="w-full rounded-xl border border-linea" />
            <p className="mt-3 text-xs text-suave">Una captura se puede falsificar: confirma siempre que el dinero llegó a tu Yape, Plin o banco antes de enviar.</p>
            <a href={comprobante.url} target="_blank" rel="noreferrer" className="mt-2 inline-block text-sm font-semibold text-mag">Abrir en grande</a>
          </div>
        </div>
      )}
      <Aviso texto={aviso} />
    </div>
  );
}
