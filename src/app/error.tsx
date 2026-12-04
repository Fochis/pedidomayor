"use client";

import { useEffect } from "react";
import Link from "next/link";
import { reportarError } from "@/lib/errores";

// Si una página falla, se muestra esto en lugar de una pantalla en blanco (y se guarda el error).
export default function ErrorPagina({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    reportarError(error, error.digest ? `Página (${error.digest})` : "Página");
  }, [error]);

  return (
    <main className="grid min-h-dvh place-items-center bg-crema px-4">
      <div className="tarjeta max-w-md space-y-4 text-center">
        <p className="text-4xl" aria-hidden>😕</p>
        <h1 className="font-display text-2xl font-extrabold">Algo salió mal</h1>
        <p className="text-suave">Ya nos llegó el aviso para revisarlo. Intenta de nuevo; si sigue pasando, vuelve en unos minutos.</p>
        <div className="flex flex-wrap justify-center gap-2">
          <button onClick={reset} className="btn-principal">Intentar de nuevo</button>
          <Link href="/" className="btn-secundario">Ir al inicio</Link>
        </div>
      </div>
    </main>
  );
}
