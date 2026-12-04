"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { crearClienteNavegador } from "@/lib/supabase/cliente";
import { fechaCorta, hace, numero } from "@/lib/formato";

export type ErrorApp = {
  id: number;
  origen: "navegador" | "servidor";
  mensaje: string;
  ruta: string | null;
  detalle: string | null;
  navegador: string | null;
  tienda: string | null;
  veces: number;
  primero: string;
  ultimo: string;
};

// Nombre simple del equipo a partir del "user agent"
function equipo(ua: string | null) {
  if (!ua) return null;
  const so = /Android/i.test(ua) ? "Android" : /iPhone|iPad/i.test(ua) ? "iPhone" : /Windows/i.test(ua) ? "Windows" : /Mac OS/i.test(ua) ? "Mac" : "Otro";
  const nav = /Edg\//.test(ua) ? "Edge" : /SamsungBrowser/.test(ua) ? "Samsung" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "";
  return [so, nav].filter(Boolean).join(" · ");
}

export default function ListaErrores({ errores }: { errores: ErrorApp[] }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState<number | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState("");

  async function borrar(id: number | null) {
    if (id === null && !confirm("¿Borrar todos los errores? Hazlo cuando ya los revisaste.")) return;
    setOcupado(true);
    setAviso("");
    const { error } = await crearClienteNavegador().rpc("admin_borrar_errores", { p_id: id });
    setOcupado(false);
    if (error) return setAviso("No se pudo borrar. Intenta de nuevo.");
    router.refresh();
  }

  if (!errores.length) {
    return (
      <div className="tarjeta text-center">
        <p className="text-3xl" aria-hidden>✅</p>
        <p className="font-semibold">No hay errores guardados</p>
        <p className="text-sm text-suave">Cuando algo falle en la aplicación aparecerá aquí.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-suave">
          {numero(errores.length)} {errores.length === 1 ? "error distinto" : "errores distintos"} · {numero(errores.reduce((s, e) => s + e.veces, 0))} veces en total
        </p>
        <button onClick={() => borrar(null)} disabled={ocupado} className="btn-secundario text-sm">Borrar todos</button>
      </div>
      {aviso && <p className="aviso-error">{aviso}</p>}
      <ul className="space-y-2">
        {errores.map((e) => (
          <li key={e.id} className="tarjeta space-y-2">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <p className="break-words font-semibold">{e.mensaje}</p>
                <p className="text-xs text-suave">
                  <span className={`mr-1 rounded-full px-2 py-0.5 font-semibold ${e.origen === "servidor" ? "bg-corn-claro text-cafe" : "bg-mag/10 text-mag-oscuro"}`}>
                    {e.origen === "servidor" ? "Servidor" : "Navegador"}
                  </span>
                  {e.ruta && <span className="break-all">{e.ruta}</span>}
                  {e.tienda && <> · {e.tienda}</>}
                  {equipo(e.navegador) && <> · {equipo(e.navegador)}</>}
                </p>
              </div>
              <div className="text-right text-xs text-suave">
                <p className="font-display text-lg font-extrabold text-ink">{numero(e.veces)}×</p>
                <p title={fechaCorta(e.ultimo)} suppressHydrationWarning>{hace(e.ultimo)}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 text-sm">
              {e.detalle && (
                <button onClick={() => setAbierto(abierto === e.id ? null : e.id)} className="font-semibold text-mag">
                  {abierto === e.id ? "Ocultar detalle" : "Ver detalle"}
                </button>
              )}
              <button onClick={() => borrar(e.id)} disabled={ocupado} className="font-semibold text-suave hover:text-ink">Ya lo revisé (borrar)</button>
            </div>
            {abierto === e.id && e.detalle && (
              <pre className="max-h-64 overflow-auto whitespace-pre-wrap break-all rounded-lg bg-ink/5 p-3 text-xs">{e.detalle}</pre>
            )}
            <p className="text-xs text-suave">Primera vez: {fechaCorta(e.primero)}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
