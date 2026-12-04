"use client";

import { useState } from "react";
import { crearClienteNavegador } from "@/lib/supabase/cliente";
import { ES_VENTA, ESTADOS, type EstadoPedido, type FilaPedido, type ItemPedido } from "@/lib/db";
import { diaClave } from "@/lib/formato";
import { descargarExcel, fechaLima, nombreArchivo, type Hoja } from "@/lib/excel";

const textoEstado = (e: EstadoPedido) => ESTADOS.find((x) => x.valor === e)?.texto ?? e;

// Día siguiente de "AAAA-MM-DD" (para incluir todo el día "hasta")
function diaSiguiente(dia: string) {
  const d = new Date(`${dia}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

type Linea = { p: FilaPedido; it: ItemPedido };

export default function ExportarPedidos({ tiendaId, tienda }: { tiendaId: string; tienda: string }) {
  const hoy = diaClave(new Date());
  const [abierto, setAbierto] = useState(false);
  const [desde, setDesde] = useState(`${hoy.slice(0, 8)}01`);
  const [hasta, setHasta] = useState(hoy);
  const [cancelados, setCancelados] = useState(false);
  const [estado, setEstado] = useState<"" | "cargando" | string>("");

  async function descargar() {
    if (!desde || !hasta || desde > hasta) return setEstado("Revisa las fechas: «Desde» debe ser antes de «Hasta».");
    setEstado("cargando");
    try {
      const supabase = crearClienteNavegador();
      const pedidos: FilaPedido[] = [];
      for (let i = 0; i < 20; i++) {
        let consulta = supabase
          .from("pedidos")
          .select("*")
          .eq("tienda_id", tiendaId)
          .gte("creado", `${desde}T00:00:00-05:00`)
          .lt("creado", `${diaSiguiente(hasta)}T00:00:00-05:00`)
          .order("creado", { ascending: true })
          .range(i * 1000, i * 1000 + 999);
        if (!cancelados) consulta = consulta.neq("estado", "cancelado");
        const { data, error } = await consulta.returns<FilaPedido[]>();
        if (error) throw error;
        pedidos.push(...(data ?? []));
        if (!data || data.length < 1000) break;
      }
      if (!pedidos.length) return setEstado("No hay pedidos en esas fechas.");

      const hojaPedidos: Hoja<FilaPedido> = {
        nombre: "Pedidos",
        filas: pedidos,
        columnas: [
          { titulo: "Código", ancho: 11, valor: (p) => p.codigo },
          { titulo: "Fecha", ancho: 17, tipo: "fecha", valor: (p) => fechaLima(p.creado) },
          { titulo: "Estado", ancho: 11, valor: (p) => textoEstado(p.estado) },
          { titulo: "Cliente", ancho: 28, valor: (p) => p.cliente_nombre },
          { titulo: "Celular", ancho: 12, tipo: "texto", valor: (p) => p.cliente_celular },
          { titulo: "Ciudad", ancho: 14, valor: (p) => p.ciudad },
          { titulo: "Agencia", ancho: 16, valor: (p) => p.agencia },
          { titulo: "Forma de pago", ancho: 14, valor: (p) => p.pago },
          { titulo: "N.° de guía", ancho: 16, tipo: "texto", valor: (p) => p.guia },
          { titulo: "Unidades", ancho: 10, tipo: "numero", valor: (p) => p.unidades },
          { titulo: "Total", ancho: 13, tipo: "soles", valor: (p) => Number(p.total) },
          { titulo: "Ahorro del cliente", ancho: 13, tipo: "soles", valor: (p) => Number(p.ahorro) },
          { titulo: "Comprobante", ancho: 12, valor: (p) => (p.comprobante ? "Sí" : "No") },
        ],
      };

      const lineas: Linea[] = pedidos.flatMap((p) => p.items.map((it) => ({ p, it })));
      const hojaDetalle: Hoja<Linea> = {
        nombre: "Detalle de productos",
        filas: lineas,
        columnas: [
          { titulo: "Código", ancho: 11, valor: (l) => l.p.codigo },
          { titulo: "Fecha", ancho: 17, tipo: "fecha", valor: (l) => fechaLima(l.p.creado) },
          { titulo: "Estado", ancho: 11, valor: (l) => textoEstado(l.p.estado) },
          { titulo: "Cliente", ancho: 24, valor: (l) => l.p.cliente_nombre },
          { titulo: "Producto", ancho: 34, valor: (l) => l.it.nombre },
          { titulo: "Talla / color", ancho: 14, valor: (l) => l.it.variante },
          { titulo: "Cantidad", ancho: 10, tipo: "numero", valor: (l) => l.it.cantidad },
          { titulo: "Precio", ancho: 12, tipo: "soles", valor: (l) => Number(l.it.precio) },
          { titulo: "Tipo de precio", ancho: 13, valor: (l) => (l.it.por_mayor ? "Por mayor" : "Por menor") },
          { titulo: "Subtotal", ancho: 13, tipo: "soles", valor: (l) => Number(l.it.subtotal) },
        ],
      };

      type FilaResumen = { concepto: string; pedidos: number; unidades: number; total: number };
      const resumen: FilaResumen[] = ESTADOS.filter((e) => cancelados || e.valor !== "cancelado").map((e) => {
        const grupo = pedidos.filter((p) => p.estado === e.valor);
        return { concepto: e.texto, pedidos: grupo.length, unidades: grupo.reduce((s, p) => s + p.unidades, 0), total: grupo.reduce((s, p) => s + Number(p.total), 0) };
      });
      const ventas = pedidos.filter((p) => ES_VENTA(p.estado));
      resumen.push({
        concepto: "Ventas (pagado + enviado + entregado)",
        pedidos: ventas.length,
        unidades: ventas.reduce((s, p) => s + p.unidades, 0),
        total: ventas.reduce((s, p) => s + Number(p.total), 0),
      });
      const hojaResumen: Hoja<FilaResumen> = {
        nombre: "Resumen",
        filas: resumen,
        columnas: [
          { titulo: `${tienda} · del ${desde.split("-").reverse().join("/")} al ${hasta.split("-").reverse().join("/")}`, ancho: 40, valor: (r) => r.concepto },
          { titulo: "Pedidos", ancho: 10, tipo: "numero", valor: (r) => r.pedidos },
          { titulo: "Unidades", ancho: 10, tipo: "numero", valor: (r) => r.unidades },
          { titulo: "Total", ancho: 14, tipo: "soles", valor: (r) => r.total },
        ],
      };

      await descargarExcel(nombreArchivo("pedidos", tienda, desde, "al", hasta), [hojaResumen, hojaPedidos, hojaDetalle]);
      setEstado(`Listo ✅ ${pedidos.length} ${pedidos.length === 1 ? "pedido" : "pedidos"} descargados.`);
    } catch {
      setEstado("No se pudo armar el Excel. Revisa tu internet e inténtalo otra vez.");
    }
  }

  if (!abierto) {
    return (
      <button className="btn-secundario h-10 px-4 text-sm" onClick={() => { setAbierto(true); setEstado(""); }}>
        ⬇️ Descargar Excel
      </button>
    );
  }

  return (
    <div className="tarjeta w-full space-y-3">
      <div className="flex items-center justify-between gap-2">
        <p className="font-display font-extrabold">Descargar pedidos en Excel</p>
        <button className="h-9 rounded-xl px-3 text-suave hover:bg-crema" onClick={() => setAbierto(false)} aria-label="Cerrar">✕</button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="campo">
          Desde
          <input type="date" value={desde} max={hoy} onChange={(e) => setDesde(e.target.value)} />
        </label>
        <label className="campo">
          Hasta
          <input type="date" value={hasta} max={hoy} onChange={(e) => setHasta(e.target.value)} />
        </label>
      </div>
      <div className="flex flex-wrap gap-2 text-sm">
        {[
          { texto: "Este mes", d: `${hoy.slice(0, 8)}01`, h: hoy },
          { texto: "Mes pasado", ...(() => { const fin = new Date(`${hoy.slice(0, 8)}01T00:00:00Z`); fin.setUTCDate(0); const f = fin.toISOString().slice(0, 10); return { d: `${f.slice(0, 8)}01`, h: f }; })() },
          { texto: "Este año", d: `${hoy.slice(0, 4)}-01-01`, h: hoy },
        ].map((r) => (
          <button key={r.texto} type="button" className="h-8 rounded-full border border-linea bg-white px-3 font-semibold" onClick={() => { setDesde(r.d); setHasta(r.h); }}>
            {r.texto}
          </button>
        ))}
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" className="h-4 w-4 accent-mag" checked={cancelados} onChange={(e) => setCancelados(e.target.checked)} />
        Incluir pedidos cancelados
      </label>
      <button className="btn-principal h-10 px-5 text-sm" disabled={estado === "cargando"} onClick={descargar}>
        {estado === "cargando" ? "Armando el Excel…" : "Descargar"}
      </button>
      {estado && estado !== "cargando" && <p className="text-sm" role="status">{estado}</p>}
      <p className="text-xs text-suave">Trae 3 hojas: Resumen, Pedidos (uno por fila) y Detalle de productos. Se abre en Excel, Google Sheets o WPS.</p>
    </div>
  );
}
