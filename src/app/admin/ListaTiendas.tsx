"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { crearClienteNavegador } from "@/lib/supabase/cliente";
import { diaClave, hace, numero, solesCorto } from "@/lib/formato";
import { descargarExcel, fechaLima, nombreArchivo } from "@/lib/excel";
import Aviso, { useAviso } from "../panel/Aviso";
import { PLANES } from "@/lib/planes";
import { refrescarCatalogo } from "@/lib/refrescarCatalogo";
import { diasDePro, proPorVencer, textoVence } from "@/lib/adminDatos";

const PLANES_LIMITE_GRATIS = PLANES.gratis.productos;

export type Totales = {
  usuarios: number;
  sin_confirmar: number;
  sin_tienda: number;
  tiendas: number;
  tiendas_7d: number;
  pausadas: number;
  pro?: number;
  piden_pro?: number;
  pedidos_hoy: number;
  pedidos_30d: number;
  ventas_30d: number;
  errores_24h?: number;
};

export type TiendaAdmin = {
  id: string;
  slug: string;
  nombre: string;
  creado: string;
  correo: string | null;
  correo_confirmado: boolean;
  ultimo_ingreso: string | null;
  productos: number;
  productos_activos: number;
  pedidos: number;
  pedidos_30d: number;
  ventas: number | string;
  ventas_30d: number | string;
  ultimo_pedido: string | null;
  pausada: boolean;
  pausada_motivo: string | null;
  pausada_en: string | null;
  plan?: "gratis" | "pro";
  plan_vigente?: "gratis" | "pro";
  plan_hasta?: string | null;
  plan_solicitado?: string | null;
};

type Filtro = "todas" | "activas" | "sinProductos" | "sinPedidos" | "pausadas" | "pidenPro" | "pro" | "porVencer";
type Orden = "nuevas" | "pedidos" | "ventas" | "actividad";

const FILTROS: { valor: Filtro; texto: string; prueba: (t: TiendaAdmin) => boolean }[] = [
  { valor: "todas", texto: "Todas", prueba: () => true },
  { valor: "activas", texto: "Con pedidos (30 días)", prueba: (t) => t.pedidos_30d > 0 },
  { valor: "sinProductos", texto: "Sin productos", prueba: (t) => t.productos_activos === 0 },
  { valor: "sinPedidos", texto: "Sin pedidos", prueba: (t) => t.pedidos === 0 },
  { valor: "pausadas", texto: "Pausadas", prueba: (t) => t.pausada },
  { valor: "pidenPro", texto: "Piden Pro", prueba: (t) => !!t.plan_solicitado },
  { valor: "pro", texto: "Plan Pro", prueba: (t) => t.plan_vigente === "pro" },
  { valor: "porVencer", texto: "Pro por vencer", prueba: (t) => proPorVencer(t) },
];

const DURACIONES = [
  { texto: "1 mes", meses: 1 },
  { texto: "3 meses", meses: 3 },
  { texto: "12 meses", meses: 12 },
  { texto: "Sin fecha de fin", meses: 0 },
];

const fechaCorta = (iso: string) => new Date(iso).toLocaleDateString("es-PE", { day: "numeric", month: "short", year: "numeric", timeZone: "America/Lima" });

const MOTIVOS = ["Productos o contenido no permitido", "Reportes de estafa", "Datos falsos", "A pedido del dueño"];

type Cobrado = { esteMes: number; mesPasado: number; disponible: boolean };

export default function ListaTiendas({ totales, tiendas, cobrado, grafico }: { totales: Totales; tiendas: TiendaAdmin[]; cobrado: Cobrado; grafico: React.ReactNode }) {
  const router = useRouter();
  const { aviso, mostrar } = useAviso();
  const [busqueda, setBusqueda] = useState("");
  const [filtro, setFiltro] = useState<Filtro>("todas");
  const [orden, setOrden] = useState<Orden>("nuevas");
  const [pausando, setPausando] = useState<TiendaAdmin | null>(null);
  const [motivo, setMotivo] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [cambiando, setCambiando] = useState<TiendaAdmin | null>(null);
  const [nuevoPlan, setNuevoPlan] = useState<"gratis" | "pro">("pro");
  const [meses, setMeses] = useState(1);

  useEffect(() => {
    if (!pausando && !cambiando) return;
    const cerrar = (e: KeyboardEvent) => { if (e.key === "Escape") { setPausando(null); setCambiando(null); } };
    window.addEventListener("keydown", cerrar);
    return () => window.removeEventListener("keydown", cerrar);
  }, [pausando, cambiando]);

  const porVencer = tiendas
    .filter((t) => proPorVencer(t))
    .sort((a, b) => (a.plan_hasta ?? "").localeCompare(b.plan_hasta ?? ""));
  const q = busqueda.trim().toLowerCase();
  const prueba = FILTROS.find((f) => f.valor === filtro)!.prueba;
  const lista = tiendas
    .filter((t) => prueba(t) && (!q || t.nombre.toLowerCase().includes(q) || t.slug.includes(q) || (t.correo ?? "").toLowerCase().includes(q)))
    .sort((a, b) => {
      if (orden === "pedidos") return b.pedidos_30d - a.pedidos_30d || b.pedidos - a.pedidos;
      if (orden === "ventas") return Number(b.ventas_30d) - Number(a.ventas_30d) || Number(b.ventas) - Number(a.ventas);
      if (orden === "actividad") return (b.ultimo_pedido ?? b.ultimo_ingreso ?? "").localeCompare(a.ultimo_pedido ?? a.ultimo_ingreso ?? "");
      return b.creado.localeCompare(a.creado);
    });

  async function cambiarPausa(t: TiendaAdmin, pausar: boolean, texto?: string) {
    setOcupado(true);
    const supabase = crearClienteNavegador();
    const { error } = await supabase.rpc("admin_pausar_tienda", { p_tienda: t.id, p_pausar: pausar, p_motivo: texto ?? null });
    setOcupado(false);
    if (error) return mostrar("No se pudo guardar. Inténtalo otra vez.");
    setPausando(null);
    mostrar(pausar ? `${t.nombre} quedó pausada` : `${t.nombre} volvió a estar activa ✅`);
    router.refresh();
    refrescarCatalogo(t.slug);
  }

  function abrirPlan(t: TiendaAdmin) {
    setCambiando(t);
    setNuevoPlan(t.plan_vigente === "pro" && !proPorVencer(t) ? "gratis" : "pro");
    setMeses(1);
  }

  async function guardarPlan() {
    if (!cambiando) return;
    let hasta: string | null = null;
    if (nuevoPlan === "pro" && meses > 0) {
      const d = new Date();
      d.setMonth(d.getMonth() + meses);
      hasta = d.toISOString();
    }
    setOcupado(true);
    const { error } = await crearClienteNavegador().rpc("admin_cambiar_plan", { p_tienda: cambiando.id, p_plan: nuevoPlan, p_hasta: hasta });
    setOcupado(false);
    if (error) return mostrar("No se pudo cambiar el plan. Inténtalo otra vez.");
    mostrar(`${cambiando.nombre}: plan ${nuevoPlan === "pro" ? "Pro" : "Gratis"} ✅`);
    setCambiando(null);
    router.refresh();
  }

  async function descargar() {
    try {
      await descargarExcel(nombreArchivo("tiendas-pedidomayor", diaClave(new Date())), [
        {
          nombre: "Tiendas",
          filas: lista,
          columnas: [
            { titulo: "Tienda", ancho: 28, valor: (t: TiendaAdmin) => t.nombre },
            { titulo: "Link", ancho: 22, valor: (t: TiendaAdmin) => `/${t.slug}` },
            { titulo: "Correo del dueño", ancho: 30, valor: (t: TiendaAdmin) => t.correo },
            { titulo: "Creada", ancho: 17, tipo: "fecha", valor: (t: TiendaAdmin) => fechaLima(t.creado) },
            { titulo: "Último ingreso", ancho: 17, tipo: "fecha", valor: (t: TiendaAdmin) => (t.ultimo_ingreso ? fechaLima(t.ultimo_ingreso) : null) },
            { titulo: "Productos activos", ancho: 10, tipo: "numero", valor: (t: TiendaAdmin) => t.productos_activos },
            { titulo: "Pedidos", ancho: 10, tipo: "numero", valor: (t: TiendaAdmin) => t.pedidos },
            { titulo: "Pedidos 30 días", ancho: 10, tipo: "numero", valor: (t: TiendaAdmin) => t.pedidos_30d },
            { titulo: "Ventas", ancho: 14, tipo: "soles", valor: (t: TiendaAdmin) => Number(t.ventas) },
            { titulo: "Ventas 30 días", ancho: 14, tipo: "soles", valor: (t: TiendaAdmin) => Number(t.ventas_30d) },
            { titulo: "Último pedido", ancho: 17, tipo: "fecha", valor: (t: TiendaAdmin) => (t.ultimo_pedido ? fechaLima(t.ultimo_pedido) : null) },
            { titulo: "Estado", ancho: 12, valor: (t: TiendaAdmin) => (t.pausada ? "Pausada" : "Activa") },
            { titulo: "Plan", ancho: 10, valor: (t: TiendaAdmin) => (t.plan_vigente === "pro" ? "Pro" : "Gratis") },
            { titulo: "Pro hasta", ancho: 17, tipo: "fecha", valor: (t: TiendaAdmin) => (t.plan_vigente === "pro" && t.plan_hasta ? fechaLima(t.plan_hasta) : null) },
            { titulo: "Pidió Pro", ancho: 17, tipo: "fecha", valor: (t: TiendaAdmin) => (t.plan_solicitado ? fechaLima(t.plan_solicitado) : null) },
          ],
        },
      ]);
    } catch {
      mostrar("No se pudo armar el Excel");
    }
  }

  return (
    <div className="contenedor space-y-6 py-6 lg:py-10">
      <div>
        <p className="text-sm font-semibold text-suave">Solo para el equipo de PedidoMayor</p>
        <h1 className="font-display text-2xl font-extrabold sm:text-3xl">Tiendas registradas</h1>
        <p className="mt-1 max-w-2xl text-sm text-suave">
          Números de cada tienda para ver cómo se usa PedidoMayor. Aquí no se ven los datos de los clientes de cada tienda.
        </p>
      </div>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {[
          { titulo: "Tiendas", valor: numero(totales.tiendas), nota: `${numero(totales.tiendas_7d)} nuevas esta semana · ${numero(totales.pro ?? 0)} Pro${totales.piden_pro ? ` · ${numero(totales.piden_pro)} piden Pro` : ""}` },
          { titulo: "Cuentas", valor: numero(totales.usuarios), nota: `${numero(totales.sin_tienda)} sin tienda · ${numero(totales.sin_confirmar)} sin confirmar correo` },
          { titulo: "Pedidos", valor: numero(totales.pedidos_30d), nota: `últimos 30 días · ${numero(totales.pedidos_hoy)} hoy` },
          { titulo: "Ventas de las tiendas", valor: solesCorto(Number(totales.ventas_30d)), nota: "últimos 30 días (pagados, enviados y entregados)" },
        ].map((t) => (
          <div key={t.titulo} className="tarjeta">
            <p className="text-sm font-semibold text-suave">{t.titulo}</p>
            <p className="font-display text-2xl font-extrabold">{t.valor}</p>
            <p className="text-xs text-suave">{t.nota}</p>
          </div>
        ))}
        <Link href="/admin/cobros" className="tarjeta col-span-2 hover:border-mag lg:col-span-1">
          <p className="text-sm font-semibold text-suave">Lo que cobraste</p>
          <p className="font-display text-2xl font-extrabold">{cobrado.disponible ? solesCorto(cobrado.esteMes) : "—"}</p>
          <p className="text-xs text-suave">este mes · mes pasado {solesCorto(cobrado.mesPasado)} · <span className="font-semibold text-mag">Ver cobros →</span></p>
        </Link>
      </section>

      {porVencer.length > 0 && (
        <section className="tarjeta border-corn bg-corn-claro">
          <h2 className="font-display text-lg font-extrabold text-cafe">⏰ Pro por vencer ({porVencer.length})</h2>
          <p className="text-sm text-cafe">Tiendas con Pro que vence en los próximos 7 días o que venció hace poco. Escríbeles para cobrar y renovar.</p>
          <ul className="mt-3 divide-y divide-corn">
            {porVencer.map((t) => {
              const dias = diasDePro(t)!;
              return (
                <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <div className="min-w-0">
                    <p className="font-semibold">{t.nombre} <span className={`ml-1 rounded-full px-2 py-0.5 text-xs font-semibold ${dias < 0 ? "bg-mag text-white" : "bg-corn text-ink"}`} suppressHydrationWarning>{textoVence(dias)}</span></p>
                    <p className="truncate text-sm text-cafe">{t.correo ?? "—"}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Link href={`/admin/cobros?tienda=${t.id}`} className="btn-secundario flex h-9 items-center px-3 text-sm">Anotar cobro</Link>
                    <button className="btn-secundario h-9 px-3 text-sm" onClick={() => abrirPlan(t)}>Renovar plan</button>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {grafico}

      <Link href="/admin/errores" className={`tarjeta flex items-center justify-between gap-3 hover:border-mag ${totales.errores_24h ? "border-red-300 bg-red-50" : ""}`}>
        <div>
          <p className="font-semibold">Errores de la aplicación</p>
          <p className="text-sm text-suave">
            {totales.errores_24h ? `${numero(totales.errores_24h)} en las últimas 24 horas` : "Ninguno en las últimas 24 horas"}
          </p>
        </div>
        <span className="text-sm font-semibold text-mag">Ver errores →</span>
      </Link>

      <div className="tarjeta space-y-3">
        <div className="flex flex-wrap gap-2">
          <input
            type="search"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar por nombre, link o correo…"
            aria-label="Buscar tienda"
            className="h-11 w-full min-w-0 rounded-xl border border-linea bg-white px-3 sm:w-auto sm:flex-1"
          />
          <select value={orden} onChange={(e) => setOrden(e.target.value as Orden)} aria-label="Ordenar tiendas" className="h-11 w-full rounded-xl border border-linea bg-white px-3 text-sm sm:w-auto">
            <option value="nuevas">Más nuevas</option>
            <option value="pedidos">Más pedidos (30 días)</option>
            <option value="ventas">Más ventas (30 días)</option>
            <option value="actividad">Actividad reciente</option>
          </select>
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar tiendas">
          {FILTROS.map((f) => (
            <button
              key={f.valor}
              onClick={() => setFiltro(f.valor)}
              aria-pressed={filtro === f.valor}
              className={`h-9 rounded-full border px-3 text-sm font-semibold ${filtro === f.valor ? "border-mag bg-mag text-white" : "border-linea bg-white text-ink"}`}
            >
              {f.texto} <span className="opacity-70">{tiendas.filter(f.prueba).length}</span>
            </button>
          ))}
        </div>
        {lista.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-linea pt-3 text-sm">
            <span className="text-suave">{numero(lista.length)} {lista.length === 1 ? "tienda" : "tiendas"}</span>
            <button className="btn-secundario h-9 px-3 text-sm" onClick={descargar}>⬇️ Excel</button>
          </div>
        )}
      </div>

      {lista.length === 0 ? (
        <p className="tarjeta py-8 text-center text-suave">{tiendas.length ? "No hay tiendas con ese filtro." : "Todavía no hay tiendas registradas."}</p>
      ) : (
        <ul className="grid gap-3 xl:grid-cols-2">
          {lista.map((t) => (
            <li key={t.id} className={`tarjeta ${t.pausada ? "border-mag/40 bg-[#fdf2f5]" : ""}`}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate font-semibold">{t.nombre}</p>
                    {t.pausada && <span className="rounded-full bg-mag px-2 py-0.5 text-xs font-semibold text-white">Pausada</span>}
                    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${t.plan_vigente === "pro" ? "bg-ink text-white" : "bg-crema text-suave"}`}>
                      {t.plan_vigente === "pro" ? `Pro${t.plan_hasta ? ` hasta ${fechaCorta(t.plan_hasta)}` : ""}` : "Gratis"}
                    </span>
                    {t.plan_solicitado && <span className="rounded-full bg-corn px-2 py-0.5 text-xs font-semibold text-ink">⭐ Pidió Pro</span>}
                    {proPorVencer(t) && (
                      <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${diasDePro(t)! < 0 ? "bg-mag text-white" : "bg-corn text-ink"}`} suppressHydrationWarning>
                        ⏰ {textoVence(diasDePro(t)!)}
                      </span>
                    )}
                    {!t.correo_confirmado && <span className="rounded-full bg-corn-claro px-2 py-0.5 text-xs font-semibold text-cafe">Correo sin confirmar</span>}
                  </div>
                  <a href={`/${t.slug}`} target="_blank" rel="noreferrer" className="text-sm font-semibold text-mag">/{t.slug} ↗</a>
                  <p className="truncate text-sm text-suave">{t.correo ?? "—"}</p>
                </div>
                <div className="text-right">
                  <p className="font-display text-xl font-extrabold">{solesCorto(Number(t.ventas_30d))}</p>
                  <p className="text-xs text-suave">ventas 30 días</p>
                </div>
              </div>
              <dl className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-crema p-2 text-center text-sm">
                <div><dt className="text-xs text-suave">Productos</dt><dd className="font-semibold">{numero(t.productos_activos)}{t.productos !== t.productos_activos && <span className="text-xs font-normal text-suave"> / {numero(t.productos)}</span>}</dd></div>
                <div><dt className="text-xs text-suave">Pedidos 30 d</dt><dd className="font-semibold">{numero(t.pedidos_30d)}</dd></div>
                <div><dt className="text-xs text-suave">Pedidos total</dt><dd className="font-semibold">{numero(t.pedidos)}</dd></div>
              </dl>
              <p className="mt-2 text-xs text-suave" suppressHydrationWarning>
                Creada {hace(t.creado)}
                {t.ultimo_pedido && <> · último pedido {hace(t.ultimo_pedido)}</>}
                {t.ultimo_ingreso && <> · entró {hace(t.ultimo_ingreso)}</>}
              </p>
              {t.pausada && (
                <p className="mt-2 text-sm text-mag" suppressHydrationWarning>
                  Pausada {t.pausada_en ? hace(t.pausada_en) : ""}{t.pausada_motivo ? `: ${t.pausada_motivo}` : ""}
                </p>
              )}
              <div className="mt-3 flex flex-wrap gap-2">
                {t.pausada ? (
                  <button className="btn-secundario h-10 px-4 text-sm" disabled={ocupado} onClick={() => cambiarPausa(t, false)}>Reactivar tienda</button>
                ) : (
                  <button className="h-10 rounded-xl border border-mag/40 px-4 text-sm font-semibold text-mag hover:bg-[#fdf2f5]" onClick={() => { setPausando(t); setMotivo(""); }}>
                    Pausar tienda
                  </button>
                )}
                <button className="btn-secundario h-10 px-4 text-sm" onClick={() => abrirPlan(t)}>Cambiar plan</button>
                <Link href={`/admin/cobros?tienda=${t.id}`} className="btn-secundario flex h-10 items-center px-4 text-sm">Anotar cobro</Link>
                {t.correo && (
                  <a className="btn-secundario flex h-10 items-center px-4 text-sm" href={`mailto:${t.correo}?subject=${encodeURIComponent(`Tu tienda ${t.nombre} en PedidoMayor`)}`}>
                    Escribir correo
                  </a>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {pausando && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-ink/50 p-4" onClick={() => setPausando(null)}>
          <div role="dialog" aria-modal="true" aria-labelledby="titulo-pausa" className="tarjeta max-h-[90dvh] w-full max-w-md space-y-3 overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <p id="titulo-pausa" className="font-display text-lg font-extrabold">Pausar «{pausando.nombre}»</p>
            <p className="text-sm text-suave">
              Su catálogo dejará de mostrarse y no podrá recibir pedidos nuevos. El dueño sigue entrando a su panel y ve el aviso con el motivo. Puedes reactivarla cuando quieras; no se borra nada.
            </p>
            <div className="flex flex-wrap gap-2">
              {MOTIVOS.map((m) => (
                <button key={m} type="button" className={`h-8 rounded-full border px-3 text-xs font-semibold ${motivo === m ? "border-mag bg-mag text-white" : "border-linea bg-white"}`} onClick={() => setMotivo(m)}>
                  {m}
                </button>
              ))}
            </div>
            <label className="campo">
              Motivo (lo verá el dueño)
              <input value={motivo} maxLength={200} onChange={(e) => setMotivo(e.target.value)} placeholder="Ej.: Reportes de estafa" />
            </label>
            <div className="flex justify-end gap-2">
              <button className="btn-secundario h-10 px-4 text-sm" onClick={() => setPausando(null)}>Cancelar</button>
              <button className="btn-principal h-10 px-4 text-sm" disabled={ocupado} onClick={() => cambiarPausa(pausando, true, motivo)}>
                {ocupado ? "Pausando…" : "Pausar tienda"}
              </button>
            </div>
          </div>
        </div>
      )}
      {cambiando && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-ink/50 p-4" onClick={() => setCambiando(null)}>
          <div role="dialog" aria-modal="true" aria-labelledby="titulo-plan" className="tarjeta max-h-[90dvh] w-full max-w-md space-y-3 overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <p id="titulo-plan" className="font-display text-lg font-extrabold">Plan de «{cambiando.nombre}»</p>
            <p className="text-sm text-suave">
              Ahora: {cambiando.plan_vigente === "pro" ? `Pro${cambiando.plan_hasta ? ` hasta ${fechaCorta(cambiando.plan_hasta)}` : " sin fecha de fin"}` : "Gratis"} · {numero(cambiando.productos)} productos.
            </p>
            <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Plan">
              {(["gratis", "pro"] as const).map((p) => (
                <button key={p} type="button" role="radio" aria-checked={nuevoPlan === p} onClick={() => setNuevoPlan(p)}
                  className={`h-11 rounded-xl border font-semibold ${nuevoPlan === p ? "border-mag bg-mag text-white" : "border-linea bg-white"}`}>
                  {p === "pro" ? "Pro" : "Gratis"}
                </button>
              ))}
            </div>
            {nuevoPlan === "pro" ? (
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Duración">
                {DURACIONES.map((d) => (
                  <button key={d.texto} type="button" role="radio" aria-checked={meses === d.meses} onClick={() => setMeses(d.meses)}
                    className={`h-8 rounded-full border px-3 text-xs font-semibold ${meses === d.meses ? "border-mag bg-mag text-white" : "border-linea bg-white"}`}>
                    {d.texto}
                  </button>
                ))}
              </div>
            ) : (
              cambiando.productos > PLANES_LIMITE_GRATIS && (
                <p className="text-sm text-mag">Tiene {numero(cambiando.productos)} productos: no se borra ninguno, pero no podrá agregar más hasta bajar de {PLANES_LIMITE_GRATIS}.</p>
              )
            )}
            <div className="flex justify-end gap-2">
              <button className="btn-secundario h-10 px-4 text-sm" onClick={() => setCambiando(null)}>Cancelar</button>
              <button className="btn-principal h-10 px-4 text-sm" disabled={ocupado} onClick={guardarPlan}>{ocupado ? "Guardando…" : "Guardar plan"}</button>
            </div>
          </div>
        </div>
      )}
      <Aviso texto={aviso} />
    </div>
  );
}
