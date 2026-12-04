"use client";

import { useEffect, useState } from "react";

type EventoInstalar = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

// Botón "Instalar en mi celular": usa el aviso del navegador (Android/Chrome/Edge)
// o muestra los pasos en iPhone (Safari no tiene ese aviso). No aparece si ya está instalada.
export default function InstalarApp({ variante, nombre, claveOcultar }: { variante: "tarjeta" | "enlace"; nombre: string; claveOcultar?: string }) {
  const [evento, setEvento] = useState<EventoInstalar | null>(null);
  const [esIOS, setEsIOS] = useState(false);
  const [instalada, setInstalada] = useState(true); // oculto hasta saber
  const [pasos, setPasos] = useState(false);
  const [oculto, setOculto] = useState(false);

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
    setInstalada(standalone);
    const ua = navigator.userAgent;
    setEsIOS(/iPhone|iPad|iPod/.test(ua) || (ua.includes("Macintosh") && navigator.maxTouchPoints > 1));
    try { if (claveOcultar && localStorage.getItem(claveOcultar)) setOculto(true); } catch {}
    const alAvisar = (e: Event) => { e.preventDefault(); setEvento(e as EventoInstalar); };
    const alInstalar = () => { setInstalada(true); setEvento(null); };
    window.addEventListener("beforeinstallprompt", alAvisar);
    window.addEventListener("appinstalled", alInstalar);
    return () => {
      window.removeEventListener("beforeinstallprompt", alAvisar);
      window.removeEventListener("appinstalled", alInstalar);
    };
  }, [claveOcultar]);

  if (instalada || oculto || (!evento && !esIOS)) return null;

  async function instalar() {
    if (!evento) return setPasos((v) => !v);
    await evento.prompt();
    const { outcome } = await evento.userChoice;
    if (outcome === "accepted") setInstalada(true);
    setEvento(null);
  }

  function ocultar() {
    setOculto(true);
    try { if (claveOcultar) localStorage.setItem(claveOcultar, "1"); } catch {}
  }

  const ayudaIOS = pasos && (
    <ol className="mt-2 list-decimal space-y-1 pl-5 text-left text-sm">
      <li>Toca el botón <b>Compartir</b> (el cuadrado con la flecha ↑) abajo en Safari.</li>
      <li>Elige <b>Agregar a inicio</b>.</li>
      <li>Toca <b>Agregar</b>. Listo: aparece {nombre} en tu pantalla.</li>
    </ol>
  );

  if (variante === "enlace") {
    return (
      <div className="mx-auto max-w-sm">
        <button type="button" className="font-semibold text-mag" onClick={instalar}>📲 Agregar este catálogo a mi celular</button>
        {ayudaIOS}
      </div>
    );
  }

  return (
    <div className="tarjeta flex flex-wrap items-start gap-3">
      <span className="text-3xl" aria-hidden="true">📲</span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold">Instala {nombre} en tu celular</p>
        <p className="text-sm text-suave">Ábrelo desde tu pantalla de inicio como una app, sin descargar nada de la tienda de apps.</p>
        {ayudaIOS}
      </div>
      <div className="flex gap-2">
        <button type="button" className="btn-principal h-10 px-4 text-sm" onClick={instalar}>{evento ? "Instalar" : "Ver cómo"}</button>
        {claveOcultar && <button type="button" className="h-10 rounded-xl px-3 text-sm text-suave hover:bg-crema" onClick={ocultar} aria-label="No mostrar más">Ahora no</button>}
      </div>
    </div>
  );
}
