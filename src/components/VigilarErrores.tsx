"use client";

import { useEffect } from "react";
import { reportarError } from "@/lib/errores";

// Escucha los errores que se escapan en el navegador y los guarda para el administrador.
export default function VigilarErrores() {
  useEffect(() => {
    const alError = (e: ErrorEvent) => reportarError(e.error ?? e.message);
    const alRechazo = (e: PromiseRejectionEvent) => reportarError(e.reason, "Promesa sin atender");
    window.addEventListener("error", alError);
    window.addEventListener("unhandledrejection", alRechazo);
    return () => {
      window.removeEventListener("error", alError);
      window.removeEventListener("unhandledrejection", alRechazo);
    };
  }, []);
  return null;
}
