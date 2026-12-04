"use client";

import { useEffect } from "react";
import { crearClienteNavegador } from "@/lib/supabase/cliente";

// Cierra la sesión si nadie usó el panel en 12 horas (por ejemplo, en una cabina de internet o
// un celular prestado). Supabase gratis no tiene "cierre por inactividad", así que lo hacemos aquí.
export const INACTIVIDAD_MS = 12 * 60 * 60 * 1000;
const CLAVE = "pm:ultima-actividad";

export function venciaPorInactividad(ultima: number | null, ahora: number) {
  return ultima !== null && ahora - ultima > INACTIVIDAD_MS;
}

export default function CierreInactividad() {
  useEffect(() => {
    const leer = () => {
      const v = Number(localStorage.getItem(CLAVE));
      return Number.isFinite(v) && v > 0 ? v : null;
    };
    let cerrando = false;
    const cerrar = async () => {
      if (cerrando) return;
      cerrando = true;
      localStorage.removeItem(CLAVE);
      await crearClienteNavegador().auth.signOut({ scope: "local" }).catch(() => {});
      window.location.href = "/entrar?inactivo=1";
    };
    const revisar = () => {
      if (venciaPorInactividad(leer(), Date.now())) cerrar();
    };

    revisar(); // al abrir: si la última vez fue hace más de 12 h, se cierra
    if (!cerrando) localStorage.setItem(CLAVE, String(Date.now()));

    let ultimaEscritura = Date.now();
    const actividad = () => {
      if (Date.now() - ultimaEscritura < 60_000) return; // guardar como máximo 1 vez por minuto
      revisar();
      if (cerrando) return;
      ultimaEscritura = Date.now();
      localStorage.setItem(CLAVE, String(ultimaEscritura));
    };
    const eventos = ["pointerdown", "keydown", "scroll", "touchstart"] as const;
    eventos.forEach((e) => window.addEventListener(e, actividad, { passive: true }));
    const alVolver = () => document.visibilityState === "visible" && revisar();
    document.addEventListener("visibilitychange", alVolver);
    const reloj = setInterval(revisar, 5 * 60_000);
    return () => {
      eventos.forEach((e) => window.removeEventListener(e, actividad));
      document.removeEventListener("visibilitychange", alVolver);
      clearInterval(reloj);
    };
  }, []);
  return null;
}
