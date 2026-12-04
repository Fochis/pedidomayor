"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { crearClienteNavegador } from "@/lib/supabase/cliente";
import { diaClave, numero, solesCorto } from "@/lib/formato";
import { descargarExcel, nombreArchivo } from "@/lib/excel";
import { MEDIOS_COBRO, diasDePro, leerMonto, resumenCobros, textoVence, type Cobro } from "@/lib/adminDatos";
import Aviso, { useAviso } from "../../panel/Aviso";

export type TiendaCorta = { id: string; nombre: string; slug: string; plan_vigente?: string | null; plan_hasta?: string | null };

const fechaBonita = (dia: string) =>
  new Date(`${dia}T12:00:00`).toLocaleDateString("es-PE", { day: "numeric", month: "short", year: "numeric" });

export default function ListaCobros({ cobros, tiendas, tiendaInicial }: { cobros: Cobro[]; tiendas: TiendaCorta[]; tiendaInicial: string }) {
  const router = useRouter();
  const { aviso, mostrar } = useAviso();
  const hoy = diaClave(new Date());
  const [tienda, setTienda] = useState(tiendaInicial);
  const [monto, setMonto] = useState("");
  const [medio, setMedio] = useState<(typeof MEDIOS_COBRO)[number]>("Yape");
  const [fecha, setFecha] = useState(hoy);
  const [nota, setNota] = useState("");
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [filtro, setFiltro] = useState("");

  const resumen = resumenCobros(cobros, hoy);
  const lista = filtro ? cobros.filter((c) => (c.tienda_id ?? "") === filtro) : cobros;
  const elegida = tiendas.find((t) => t.id === tienda);
  const dias = elegida ? diasDePro({ plan: elegida.plan_vigente, plan_hasta: elegida.plan_hasta }) : null;

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const m = leerMonto(monto);
    if (!tienda) return setError("Elige la tienda que te pagó.");
    if (m === null) return setError("Escribe un monto válido, por ejemplo 30 o 29.90.");
    if (!fecha || fecha > hoy) return setError("La fecha no puede ser futura.");
    setOcupado(true);
    const { error: err } = await crearClienteNavegador().rpc("admin_agregar_cobro", {
      p_tienda: tienda, p_monto: m, p_medio: medio, p_fecha: fecha, p_nota: nota.trim() || null,
    });
    setOcupado(false);
    if (err) return setError(err.message.includes("demasiados") ? "Anotaste muchos cobros seguidos. Espera un momento." : "No se pudo guardar. Inténtalo otra vez.");
    mostrar(`Cobro de ${solesCorto(m)} anotado ✅`);
    setMonto("");
    setNota("");
    router.refresh();
  }

  async function borrar(c: Cobro) {
    if (!confirm(`¿Borrar el cobro de ${solesCorto(Number(c.monto))} de ${c.tienda_nombre} (${fechaBonita(c.fecha)})? Quedará anotado en el historial.`)) return;
    setOcupado(true);
    const { error: err } = await crearClienteNavegador().rpc("admin_borrar_cobro", { p_id: c.id });
    setOcupado(false);
    if (err) return mostrar("No se pudo borrar. Inténtalo otra vez.");
    mostrar("Cobro borrado");
    router.refresh();
  }

  async function descargar() {
    try {
      await descargarExcel(nombreArchivo("cobros-pedidomayor", hoy), [
        {
          nombre: "Cobros",
          filas: lista,
          columnas: [
            { titulo: "Fecha", ancho: 14, valor: (c: Cobro) => c.fecha },
            { titulo: "Tienda", ancho: 28, valor: (c: Cobro) => c.tienda_nombre },
            { titulo: "Link", ancho: 22, valor: (c: Cobro) => (c.slug ? `/${c.slug}` : "(tienda borrada)") },
            { titulo: "Monto", ancho: 12, tipo: "soles", valor: (c: Cobro) => Number(c.monto) },
            { titulo: "Medio", ancho: 14, valor: (c: Cobro) => c.medio },
            { titulo: "Nota", ancho: 40, valor: (c: Cobro) => c.nota ?? "" },
          ],
        },
        {
          nombre: "Por tienda",
          filas: resumen.porTienda,
          columnas: [
            { titulo: "Tienda", ancho: 28, valor: (t: (typeof resumen.porTienda)[number]) => t.nombre },
            { titulo: "Total cobrado", ancho: 14, tipo: "soles", valor: (t: (typeof resumen.porTienda)[number]) => t.monto },
            { titulo: "Pagos", ancho: 10, tipo: "numero", valor: (t: (typeof resumen.porTienda)[number]) => t.veces },
            { titulo: "Último pago", ancho: 14, valor: (t: (typeof resumen.porTienda)[number]) => t.ultimo },
          ],
        },
      ]);
    } catch {
      mostrar("No se pudo armar el Excel");
    }
  }

  return (
    <div className="space-y-6">
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[
          { titulo: "Cobrado este mes", valor: solesCorto(resumen.esteMes) },
          { titulo: "Mes pasado", valor: solesCorto(resumen.mesPasado) },
          { titulo: "Total anotado", valor: solesCorto(resumen.total), nota: `${numero(cobros.length)} ${cobros.length === 1 ? "pago" : "pagos"} de ${numero(resumen.porTienda.length)} ${resumen.porTienda.length === 1 ? "tienda" : "tiendas"}` },
        ].map((t) => (
          <div key={t.titulo} className="tarjeta">
            <p className="text-sm font-semibold text-suave">{t.titulo}</p>
            <p className="font-display text-2xl font-extrabold">{t.valor}</p>
            {t.nota && <p className="text-xs text-suave">{t.nota}</p>}
          </div>
        ))}
      </section>

      <form onSubmit={guardar} className="tarjeta space-y-3" noValidate>
        <h2 className="font-display text-lg font-extrabold">Anotar un cobro</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="campo">
            Tienda
            <select value={tienda} onChange={(e) => setTienda(e.target.value)} required>
              <option value="">Elige una tienda…</option>
              {tiendas.map((t) => (
                <option key={t.id} value={t.id}>{t.nombre} (/{t.slug}){t.plan_vigente === "pro" ? " · Pro" : ""}</option>
              ))}
            </select>
          </label>
          <label className="campo">
            Monto (S/)
            <input inputMode="decimal" value={monto} onChange={(e) => setMonto(e.target.value)} placeholder="Ej.: 30" maxLength={9} required />
          </label>
          <label className="campo">
            Fecha en que te pagó
            <input type="date" value={fecha} max={hoy} onChange={(e) => setFecha(e.target.value)} required />
          </label>
          <div className="campo">
            Medio
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Medio de pago">
              {MEDIOS_COBRO.map((m) => (
                <button key={m} type="button" role="radio" aria-checked={medio === m} onClick={() => setMedio(m)}
                  className={`h-9 rounded-full border px-3 text-sm font-semibold ${medio === m ? "border-mag bg-mag text-white" : "border-linea bg-white"}`}>
                  {m}
                </button>
              ))}
            </div>
          </div>
        </div>
        <label className="campo">
          Nota (opcional)
          <input value={nota} onChange={(e) => setNota(e.target.value)} maxLength={200} placeholder="Ej.: Pro de diciembre, N.° de operación 123456" />
        </label>
        {elegida && (
          <p className="text-sm text-suave">
            {elegida.nombre}: {elegida.plan_vigente === "pro" ? `plan Pro${dias !== null ? ` · ${textoVence(dias).toLowerCase()}` : " sin fecha de fin"}` : "plan Gratis"}.
            {elegida.plan_vigente !== "pro" && " Recuerda activarle el Pro en Tiendas → Cambiar plan."}
          </p>
        )}
        {error && <p role="alert" className="text-sm font-semibold text-mag">{error}</p>}
        <div className="flex justify-end">
          <button className="btn-principal h-11 px-5" disabled={ocupado}>{ocupado ? "Guardando…" : "Anotar cobro"}</button>
        </div>
      </form>

      {resumen.porTienda.length > 0 && (
        <section className="tarjeta">
          <h2 className="font-display text-lg font-extrabold">Por tienda</h2>
          <ul className="mt-3 divide-y divide-linea">
            {resumen.porTienda.map((t) => (
              <li key={`${t.nombre}-${t.slug}`} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span className="min-w-0 truncate"><b>{t.nombre}</b> <span className="text-suave">· {t.veces} {t.veces === 1 ? "pago" : "pagos"} · último {fechaBonita(t.ultimo)}</span></span>
                <span className="font-semibold">{solesCorto(t.monto)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="tarjeta space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-lg font-extrabold">Pagos anotados</h2>
          <div className="flex flex-wrap gap-2">
            <select value={filtro} onChange={(e) => setFiltro(e.target.value)} aria-label="Filtrar por tienda" className="h-9 rounded-xl border border-linea bg-white px-2 text-sm">
              <option value="">Todas las tiendas</option>
              {tiendas.map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
            </select>
            {lista.length > 0 && <button className="btn-secundario h-9 px-3 text-sm" onClick={descargar}>⬇️ Excel</button>}
          </div>
        </div>
        {lista.length === 0 ? (
          <p className="py-6 text-center text-suave">{cobros.length ? "Esa tienda no tiene pagos anotados." : "Todavía no anotaste ningún cobro."}</p>
        ) : (
          <ul className="divide-y divide-linea">
            {lista.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div className="min-w-0">
                  <p className="font-semibold">{solesCorto(Number(c.monto))} · {c.tienda_nombre}{!c.slug && <span className="text-xs font-normal text-suave"> (tienda borrada)</span>}</p>
                  <p className="text-sm text-suave">{fechaBonita(c.fecha)} · {c.medio}{c.nota ? ` · ${c.nota}` : ""}</p>
                </div>
                <button className="h-9 rounded-xl border border-linea px-3 text-sm font-semibold text-mag hover:bg-[#fdf2f5]" disabled={ocupado} onClick={() => borrar(c)}>
                  Borrar
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
      <Aviso texto={aviso} />
    </div>
  );
}
