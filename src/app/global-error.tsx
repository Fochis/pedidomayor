"use client";

import { useEffect } from "react";
import { reportarError } from "@/lib/errores";

// Último recurso: si falla todo el diseño de la app. Usa estilos simples porque aquí no carga el CSS.
export default function ErrorGeneral({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    reportarError(error, "App completa");
  }, [error]);

  return (
    <html lang="es">
      <body style={{ fontFamily: "system-ui, sans-serif", background: "#fbf7f2", color: "#1d1116", display: "grid", placeItems: "center", minHeight: "100dvh", margin: 0, padding: 16 }}>
        <div style={{ maxWidth: 420, textAlign: "center" }}>
          <h1 style={{ fontSize: 24 }}>Algo salió mal</h1>
          <p style={{ color: "#6b5960" }}>Ya nos llegó el aviso para revisarlo. Intenta de nuevo en unos minutos.</p>
          <button onClick={reset} style={{ background: "#b0124f", color: "#fff", border: 0, borderRadius: 12, padding: "12px 20px", fontWeight: 700, fontSize: 16 }}>
            Intentar de nuevo
          </button>
        </div>
      </body>
    </html>
  );
}
