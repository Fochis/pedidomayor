"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { DIAS_INACTIVO, esFrecuente, esInactivo, type Cliente } from "@/lib/clientes";
import { hace, numero, solesCorto } from "@/lib/formato";
import { SITIO } from "@/lib/sitio";
import Aviso, { useAviso } from "../Aviso";
import { descargarExcel, fechaLima, nombreArchivo } from "@/lib/excel";
import { diaClave } from "@/lib/formato";

type Filtro = "todos" | "frecuentes" | "inactivos" | "sinCompra";
type Orden = "reciente" | "gastado" | "compras";

const FILTROS: { valor: Filtro; texto: string; prueba: (c: Cliente) => boolean }[] = [
  { valor: "todos", texto: "Todos", prueba: () => true },
  { valor: "frecuentes", texto: "Frecuentes (3+ compras)", prueba: esFrecuente },
  { valor: "inactivos", texto: `Sin comprar hace ${DIAS_INACTIVO}+ días`, prueba: esInactivo },
  { valor: "sinCompra", texto: "Aún sin compra pagada", prueba: (c) => c.compras === 0 },
];

const primerNombre = (nombre: string) => nombre.trim().split(/\s+/)[0] ?? "";
const formatoCelular = (c: string) => c.replace(/(\d{3})(\d{3})(\d{3})/, "$1 $2 $3");

export default function ListaClientes({ clientes, tienda, slug }: { clientes: Cliente[]; tienda: string; slug: string }) {
  const { aviso, mostrar } = useAviso();
  const [busqueda, setBusqueda] = useState("");
  const [filtro, setFiltro] = useState<Filtro>("todos");
  const [orden, setOrden] = useState<Orden>("reciente");
  const mensajeBase = `Hola {nombre}, te escribe ${tienda}. ¡Llegó mercadería nueva! Mira nuestro catálogo y haz tu pedido aquí: ${SITIO}/${slug}`;
  const [mensaje, setMensaje] = useState(mensajeBase);

  // Recordar el mensaje que el dueño escribió (en su propio equipo)
  const claveMensaje = `pedidomayor:mensaje-clientes:${slug}`;
  useEffect(() => {
    try {
      const guardado = localStorage.getItem(claveMensaje);
      if (guardado) setMensaje(guardado);
    } catch {}
  }, [claveMensaje]);
  useEffect(() => {
    try { localStorage.setItem(claveMensaje, mensaje); } catch {}
  }, [claveMensaje, mensaje]);

  const q = busqueda.trim().toLowerCase();
  const qNum = q.replace(/\D/g, "");
  const prueba = FILTROS.find((f) => f.valor === filtro)!.prueba;
  const lista = clientes
    .filter((c) => prueba(c) && (!q || c.nombre.toLowerCase().includes(q) || c.ciudad.toLowerCase().includes(q) || (qNum.length >= 3 && c.celular.includes(qNum))))
    .sort((a, b) =>
      orden === "gastado" ? b.gastado - a.gastado : orden === "compras" ? b.compras - a.compras || b.gastado - a.gastado : b.ultimo.localeCompare(a.ultimo),
    );

  const conCompra = clientes.filter((c) => c.compras > 0);
  const frecuentes = clientes.filter(esFrecuente).length;
  const inactivos = clientes.filter(esInactivo).length;
  const promedio = conCompra.length ? conCompra.reduce((s, c) => s + c.gastado, 0) / conCompra.length : 0;

  const linkWhatsApp = (c: Cliente) =>
    `https://wa.me/51${c.celular}?text=${encodeURIComponent(mensaje.replaceAll("{nombre}", primerNombre(c.nombre)))}`;

  async function descargar() {
    try {
      await descargarExcel(nombreArchivo("clientes", tienda, diaClave(new Date())), [
        {
          nombre: "Clientes",
          filas: lista,
          columnas: [
            { titulo: "Cliente", ancho: 30, valor: (c: Cliente) => c.nombre },
            { titulo: "Celular", ancho: 13, tipo: "texto", valor: (c: Cliente) => c.celular },
            { titulo: "Ciudad", ancho: 14, valor: (c: Cliente) => c.ciudad },
            { titulo: "Compras pagadas", ancho: 10, tipo: "numero", valor: (c: Cliente) => c.compras },
            { titulo: "Total gastado", ancho: 14, tipo: "soles", valor: (c: Cliente) => c.gastado },
            { titulo: "Unidades", ancho: 10, tipo: "numero", valor: (c: Cliente) => c.unidades },
            { titulo: "Por confirmar", ancho: 10, tipo: "numero", valor: (c: Cliente) => c.porConfirmar },
            { titulo: "Primer pedido", ancho: 17, tipo: "fecha", valor: (c: Cliente) => fechaLima(c.primero) },
            { titulo: "Último pedido", ancho: 17, tipo: "fecha", valor: (c: Cliente) => fechaLima(c.ultimo) },
            { titulo: "Tipo", ancho: 14, valor: (c: Cliente) => (esFrecuente(c) ? "Frecuente" : esInactivo(c) ? "Por recuperar" : "") },
          ],
        },
      ]);
    } catch {
      mostrar("No se pudo armar el Excel");
    }
  }

  async function copiarNumeros() {
    const texto = lista.map((c) => `+51 ${formatoCelular(c.celular)}`).join("\n");
    try {
      await navigator.clipboard.writeText(texto);
      mostrar(`${lista.length} ${lista.length === 1 ? "número copiado" : "números copiados"} ✅`);
    } catch {
      mostrar("No se pudo copiar");
    }
  }

  return (
    <div className="contenedor space-y-6 py-6 lg:py-10">
      <div>
        <p className="text-sm font-semibold text-suave">Ventas</p>
        <h1 className="font-display text-2xl font-extrabold sm:text-3xl">Clientes</h1>
        <p className="mt-1 max-w-2xl text-sm text-suave">
          Todas las personas que te hicieron pedidos desde tu catálogo, agrupadas por su número de celular. Escríbeles cuando tengas mercadería nueva.
        </p>
      </div>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { titulo: "Clientes", valor: numero(clientes.length), nota: `${numero(conCompra.length)} con compra pagada` },
          { titulo: "Frecuentes", valor: numero(frecuentes), nota: "3 compras o más" },
          { titulo: "Por recuperar", valor: numero(inactivos), nota: `sin comprar hace ${DIAS_INACTIVO}+ días` },
          { titulo: "Gasto promedio", valor: solesCorto(Math.round(promedio * 100) / 100), nota: "por cliente que compró" },
        ].map((t) => (
          <div key={t.titulo} className="tarjeta">
            <p className="text-sm font-semibold text-suave">{t.titulo}</p>
            <p className="font-display text-2xl font-extrabold">{t.valor}</p>
            <p className="text-xs text-suave">{t.nota}</p>
          </div>
        ))}
      </section>

      <details className="tarjeta">
        <summary className="cursor-pointer font-semibold">✉️ Mensaje para tus clientes</summary>
        <div className="mt-3 space-y-2">
          <textarea
            value={mensaje}
            onChange={(e) => setMensaje(e.target.value.slice(0, 600))}
            rows={3}
            className="w-full rounded-xl border border-linea bg-white p-3 text-sm"
            aria-label="Mensaje para tus clientes"
          />
          <p className="text-xs text-suave">
            Escribe <b>{"{nombre}"}</b> y lo cambiamos por el nombre de cada cliente. El botón <b>WhatsApp</b> de cada cliente abre este mensaje listo para enviar.
          </p>
          {mensaje !== mensajeBase && (
            <button className="text-sm font-semibold text-mag" onClick={() => setMensaje(mensajeBase)}>Volver al mensaje inicial</button>
          )}
        </div>
      </details>

      <div className="tarjeta space-y-3">
        <div className="flex flex-wrap gap-2">
          <input
            type="search"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar por nombre, ciudad o celular…"
            aria-label="Buscar cliente"
            className="h-11 w-full min-w-0 rounded-xl border border-linea bg-white px-3 sm:w-auto sm:flex-1"
          />
          <select value={orden} onChange={(e) => setOrden(e.target.value as Orden)} aria-label="Ordenar clientes" className="h-11 w-full rounded-xl sm:w-auto border border-linea bg-white px-3 text-sm">
            <option value="reciente">Pedido más reciente</option>
            <option value="gastado">Más gastado</option>
            <option value="compras">Más compras</option>
          </select>
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar clientes">
          {FILTROS.map((f) => (
            <button
              key={f.valor}
              onClick={() => setFiltro(f.valor)}
              aria-pressed={filtro === f.valor}
              className={`h-9 rounded-full border px-3 text-sm font-semibold ${filtro === f.valor ? "border-mag bg-mag text-white" : "border-linea bg-white text-ink"}`}
            >
              {f.texto} <span className="opacity-70">{clientes.filter(f.prueba).length}</span>
            </button>
          ))}
        </div>
        {lista.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-linea pt-3 text-sm">
            <span className="text-suave">{numero(lista.length)} {lista.length === 1 ? "cliente" : "clientes"}</span>
            <div className="flex flex-wrap gap-2">
              <button className="btn-secundario h-9 px-3 text-sm" onClick={descargar}>⬇️ Excel</button>
              <button className="btn-secundario h-9 px-3 text-sm" onClick={copiarNumeros}>Copiar números</button>
            </div>
          </div>
        )}
      </div>

      {clientes.length === 0 ? (
        <div className="tarjeta py-10 text-center">
          <p className="text-4xl" aria-hidden="true">👥</p>
          <p className="mt-2 font-semibold">Todavía no tienes clientes</p>
          <p className="mt-1 text-sm text-suave">Cuando alguien te haga un pedido desde tu catálogo, aparecerá aquí.</p>
        </div>
      ) : lista.length === 0 ? (
        <p className="tarjeta py-8 text-center text-suave">No hay clientes con ese filtro.</p>
      ) : (
        <ul className="grid gap-3 xl:grid-cols-2">
          {lista.map((c) => (
            <li key={c.celular} className="tarjeta">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate font-semibold">{c.nombre}</p>
                    {esFrecuente(c) && <span className="rounded-full bg-corn-claro px-2 py-0.5 text-xs font-semibold text-cafe">⭐ Frecuente</span>}
                    {esInactivo(c) && <span className="rounded-full bg-crema px-2 py-0.5 text-xs font-semibold text-suave">Por recuperar</span>}
                  </div>
                  <p className="text-sm text-suave">
                    {c.ciudad} · +51 {formatoCelular(c.celular)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-display text-xl font-extrabold">{solesCorto(c.gastado)}</p>
                  <p className="text-xs text-suave">
                    {c.compras} {c.compras === 1 ? "compra" : "compras"} · {numero(c.unidades)} und.
                  </p>
                </div>
              </div>
              <p className="mt-2 text-xs text-suave" suppressHydrationWarning>
                Último pedido {hace(c.ultimo)}
                {c.porConfirmar > 0 && <> · <b className="text-cafe">{c.porConfirmar} por confirmar</b></>}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <a className="flex h-10 items-center rounded-xl bg-wa px-4 text-sm font-semibold text-white" href={linkWhatsApp(c)} target="_blank" rel="noreferrer">
                  WhatsApp
                </a>
                <Link href={`/panel/pedidos?q=${c.celular}`} className="btn-secundario flex h-10 items-center px-4 text-sm">
                  Ver sus pedidos
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
      <Aviso texto={aviso} />
    </div>
  );
}
