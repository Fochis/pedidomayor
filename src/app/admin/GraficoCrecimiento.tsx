"use client";

import { useState } from "react";
import { numero, solesCorto } from "@/lib/formato";
import type { Semana } from "@/lib/adminDatos";

type Medida = "tiendas_nuevas" | "pedidos" | "ventas" | "cobrado";

const MEDIDAS: { valor: Medida; texto: string; soles: boolean; nota: string }[] = [
  { valor: "tiendas_nuevas", texto: "Tiendas nuevas", soles: false, nota: "Tiendas creadas cada semana" },
  { valor: "pedidos", texto: "Pedidos", soles: false, nota: "Pedidos de todas las tiendas" },
  { valor: "ventas", texto: "Ventas de las tiendas", soles: true, nota: "Pagados, enviados y entregados" },
  { valor: "cobrado", texto: "Lo que cobraste", soles: true, nota: "Según los cobros que anotaste" },
];

const fmtSemana = (dia: string) => new Date(`${dia}T12:00:00`).toLocaleDateString("es-PE", { day: "numeric", month: "short" });

// Escala "redonda" para el eje: 1, 2, 5, 10, 20, 50…
function techo(max: number) {
  if (max <= 0) return 1;
  const base = 10 ** Math.floor(Math.log10(max));
  return [1, 2, 5, 10].map((m) => m * base).find((v) => v >= max) ?? 10 * base;
}

export default function GraficoCrecimiento({ semanas }: { semanas: Semana[] }) {
  const [medida, setMedida] = useState<Medida>("tiendas_nuevas");
  const m = MEDIDAS.find((x) => x.valor === medida)!;
  const serie = semanas.map((s) => ({ semana: s.semana, valor: Number(s[medida]) }));
  const escala = techo(Math.max(...serie.map((s) => s.valor), 0));
  const fmt = (n: number) => (m.soles ? solesCorto(n) : numero(n));
  const total = serie.reduce((a, s) => a + s.valor, 0);
  const actual = serie.at(-1)?.valor ?? 0;
  const anterior = serie.at(-2)?.valor ?? 0;

  return (
    <section className="tarjeta">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-lg font-extrabold">Crecimiento por semana</h2>
        <p className="text-sm text-suave">Últimas {semanas.length} semanas · {m.nota}</p>
      </div>
      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Qué mostrar">
        {MEDIDAS.map((x) => (
          <button key={x.valor} type="button" aria-pressed={medida === x.valor} onClick={() => setMedida(x.valor)}
            className={`h-9 rounded-full border px-3 text-sm font-semibold ${medida === x.valor ? "border-mag bg-mag text-white" : "border-linea bg-white"}`}>
            {x.texto}
          </button>
        ))}
      </div>
      <p className="mt-3 text-sm">
        Esta semana: <b>{fmt(actual)}</b> · semana pasada: <b>{fmt(anterior)}</b> · total {semanas.length} semanas: <b>{fmt(total)}</b>
      </p>
      <div className="mt-4 grid grid-cols-[auto_1fr] gap-x-2">
        <div className="flex h-44 flex-col justify-between text-right text-[11px] text-suave" aria-hidden="true">
          <span>{fmt(escala)}</span>
          <span>{fmt(escala / 2)}</span>
          <span>0</span>
        </div>
        <div className="relative h-44">
          <div className="absolute inset-0 flex flex-col justify-between" aria-hidden="true">
            <span className="border-t border-dashed border-linea" />
            <span className="border-t border-dashed border-linea" />
            <span className="border-t border-linea" />
          </div>
          <ol className="relative flex h-full items-end gap-1" aria-label={`${m.texto} por semana`}>
            {serie.map((s) => (
              <li key={s.semana} className="group relative flex h-full flex-1 items-end" aria-label={`Semana del ${fmtSemana(s.semana)}: ${fmt(s.valor)}`}>
                <span className="w-full rounded-t-[4px] bg-mag/85 transition group-hover:bg-mag" style={{ height: s.valor ? `max(${(s.valor / escala) * 100}%, 3px)` : 0 }} />
                <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 whitespace-nowrap rounded-lg bg-ink px-2 py-1 text-xs font-semibold text-white group-hover:block">
                  {fmtSemana(s.semana)} · {fmt(s.valor)}
                </span>
              </li>
            ))}
          </ol>
        </div>
        <span />
        <div className="mt-1 flex justify-between text-[11px] text-suave" aria-hidden="true">
          <span>{serie[0] && fmtSemana(serie[0].semana)}</span>
          <span>Esta semana</span>
        </div>
      </div>
    </section>
  );
}
