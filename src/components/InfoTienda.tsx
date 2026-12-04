"use client";

import { useEffect, useState } from "react";
import type { SucursalTienda, Tienda } from "@/lib/tiendas";
import { DIAS, ahoraEnLima, estadoAhora, hora12, linkComoLlegar, mapaEmbebido, semanaValida } from "@/lib/horario";

// "Abierto ahora / Cerrado": se calcula en el navegador (la hora cambia)
export function ChipAbierto({ tienda }: { tienda: Tienda }) {
  const [estado, setEstado] = useState<{ abierto: boolean; texto: string } | null>(null);
  useEffect(() => {
    if (!semanaValida(tienda.horarioSemana)) return;
    const s = tienda.horarioSemana;
    const actualizar = () => setEstado(estadoAhora(s));
    actualizar();
    const t = setInterval(actualizar, 60_000);
    return () => clearInterval(t);
  }, [tienda.horarioSemana]);

  if (estado) return <li className="chip">{estado.abierto ? "🟢" : "🔴"} {estado.texto}</li>;
  return tienda.horario ? <li className="chip">🕘 {tienda.horario}</li> : null;
}

// Locales físicos de la tienda (las sucursales; si no hay, la dirección principal)
export function sucursalesDe(tienda: Tienda): SucursalTienda[] {
  if (tienda.tipoLocal !== "fisica") return [];
  if (tienda.sucursales?.length) return tienda.sucursales;
  return tienda.direccion ? [{ direccion: tienda.direccion, referencia: tienda.referencia, ubicacion: tienda.ubicacion }] : [];
}

// Sección "Dónde estamos y horario" al final del catálogo
export default function InfoTienda({ tienda }: { tienda: Tienda }) {
  const semana = semanaValida(tienda.horarioSemana) ? tienda.horarioSemana : null;
  const locales = sucursalesDe(tienda);
  const fisica = locales.length > 0;
  const varias = locales.length > 1;
  const [hoy, setHoy] = useState(-1);
  useEffect(() => setHoy(ahoraEnLima().dia), []);
  if (!semana && !fisica && !tienda.horario) return null;

  return (
    <section className="contenedor grid gap-4 py-6 md:grid-cols-2" aria-label="Ubicación y horario">
      <div className={`tarjeta space-y-3 ${varias ? "md:col-span-2" : ""}`}>
        <h2 className="font-display text-lg font-extrabold">
          {fisica ? (varias ? `📍 Nuestras ${locales.length} tiendas` : "📍 Dónde estamos") : "🛒 Tienda virtual"}
        </h2>
        {fisica ? (
          <div className={varias ? "grid gap-4 md:grid-cols-2" : "space-y-3"}>
            {locales.map((s, i) => (
              <div key={i} className={`space-y-3 ${varias ? "rounded-xl border border-linea p-3" : ""}`}>
                <div>
                  {varias && <p className="text-sm font-bold text-mag">{s.nombre || (i === 0 ? "Tienda principal" : `Sucursal ${i + 1}`)}</p>}
                  <p className="font-semibold">{s.direccion}</p>
                  {s.referencia && <p className="text-sm text-suave">Referencia: {s.referencia}</p>}
                  {!varias && tienda.ciudad && <p className="text-sm text-suave">{tienda.ciudad}</p>}
                </div>
                {s.ubicacion && (
                  <>
                    <iframe
                      title={`Mapa de ${s.nombre || tienda.nombre}${varias ? ` (${i + 1})` : ""}`}
                      src={mapaEmbebido(s.ubicacion.lat, s.ubicacion.lng)}
                      className="h-48 w-full rounded-xl border border-linea"
                      loading="lazy"
                    />
                    <a
                      href={linkComoLlegar(s.ubicacion.lat, s.ubicacion.lng)}
                      target="_blank"
                      rel="noreferrer"
                      className="btn-principal flex h-11 items-center justify-center"
                    >
                      Cómo llegar{varias ? ` a ${s.nombre || (i === 0 ? "la principal" : `la sucursal ${i + 1}`)}` : ""}
                    </a>
                  </>
                )}
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm">
            Atendemos por WhatsApp y enviamos por agencia a todo el Perú{tienda.ciudad ? ` desde ${tienda.ciudad}` : ""}. No tenemos local para visitas.
          </p>
        )}
      </div>

      {(semana || tienda.horario) && (
        <div className="tarjeta space-y-3">
          <h2 className="font-display text-lg font-extrabold">🕘 Horario de atención</h2>
          {semana ? (
            <ul className="divide-y divide-linea text-sm">
              {DIAS.map((dia, i) => {
                const t = semana[i];
                return (
                  <li key={dia} className={`flex justify-between py-1.5 ${i === hoy ? "font-bold" : ""}`}>
                    <span>{dia}{i === hoy && " (hoy)"}</span>
                    <span className={t ? "" : "text-suave"}>{t ? `${hora12(t.abre)} – ${hora12(t.cierra)}` : "Cerrado"}</span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-sm">{tienda.horario}</p>
          )}
          <p className="text-xs text-suave">Puedes enviar tu pedido por WhatsApp a cualquier hora; te responden en este horario.</p>
        </div>
      )}
    </section>
  );
}
