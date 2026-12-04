"use client";

import { DIAS, resumirSemana, type Semana } from "@/lib/horario";

type Props = {
  semana: Semana;
  alCambiar: (s: Semana) => void;
  mostrar: boolean;
  alMostrar: (v: boolean) => void;
  anterior?: string | null; // horario escrito a mano antes de este editor
};

// Horario de atención: cada día abierto o cerrado, con su hora de apertura y cierre
export default function EditorHorario({ semana, alCambiar, mostrar, alMostrar, anterior }: Props) {
  const cambiarDia = (i: number, valor: Semana[number]) => alCambiar(semana.map((d, k) => (k === i ? valor : d)));

  function copiarLunes() {
    const lunes = semana[0];
    alCambiar(semana.map((d, k) => (k >= 1 && k <= 4 ? (lunes ? { ...lunes } : null) : d)));
  }

  return (
    <fieldset className="space-y-3 md:col-span-2">
      <legend className="text-sm font-semibold text-ink">Horario de atención</legend>
      <label className="flex cursor-pointer items-center gap-2 text-sm">
        <input type="checkbox" className="h-4 w-4 accent-mag" checked={mostrar} onChange={(e) => alMostrar(e.target.checked)} />
        Mostrar mi horario en el catálogo
      </label>

      {mostrar && (
        <>
          {anterior && <p className="text-xs text-suave">Antes tenías escrito: “{anterior}”. Elige los días y horas para que se vea ordenado.</p>}
          <div className="divide-y divide-linea rounded-xl border border-linea bg-white">
            {DIAS.map((dia, i) => {
              const t = semana[i];
              return (
                <div key={dia} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2">
                  <label className="flex w-32 cursor-pointer items-center gap-2 text-sm font-semibold">
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-mag"
                      checked={!!t}
                      onChange={(e) => cambiarDia(i, e.target.checked ? { abre: "09:00", cierra: "18:00" } : null)}
                    />
                    {dia}
                  </label>
                  {t ? (
                    <div className="flex items-center gap-2 text-sm">
                      <input
                        type="time"
                        aria-label={`${dia}: abre`}
                        className="h-9 rounded-lg border border-linea px-2"
                        value={t.abre}
                        onChange={(e) => e.target.value && cambiarDia(i, { ...t, abre: e.target.value })}
                      />
                      <span className="text-suave">a</span>
                      <input
                        type="time"
                        aria-label={`${dia}: cierra`}
                        className="h-9 rounded-lg border border-linea px-2"
                        value={t.cierra}
                        onChange={(e) => e.target.value && cambiarDia(i, { ...t, cierra: e.target.value })}
                      />
                      {t.cierra <= t.abre && <span className="text-xs font-semibold text-mag">La hora de cierre debe ser después</span>}
                    </div>
                  ) : (
                    <span className="text-sm text-suave">Cerrado</span>
                  )}
                </div>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button type="button" className="btn-secundario h-9 px-3 text-sm" onClick={copiarLunes}>
              Copiar el lunes de martes a viernes
            </button>
            <p className="text-sm">
              <span className="text-suave">Tus clientes verán:</span> <b>{resumirSemana(semana)}</b>
            </p>
          </div>
        </>
      )}
    </fieldset>
  );
}
