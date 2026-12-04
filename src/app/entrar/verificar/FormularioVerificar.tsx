"use client";

import { useState } from "react";
import { crearClienteNavegador } from "@/lib/supabase/cliente";
import { verificarCodigo } from "@/lib/dosPasos";
import CampoCodigo from "@/components/CampoCodigo";

export default function FormularioVerificar({ destino }: { destino: string }) {
  const [supabase] = useState(crearClienteNavegador);
  const [codigo, setCodigo] = useState("");
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setOcupado(true);
    const fallo = await verificarCodigo(supabase, codigo);
    if (fallo) {
      setOcupado(false);
      setCodigo("");
      return setError(fallo);
    }
    // Carga completa: así el servidor ya lee la sesión verificada
    window.location.href = destino;
  }

  return (
    <form onSubmit={enviar} className="space-y-4">
      <CampoCodigo valor={codigo} alCambiar={setCodigo} autoFocus />
      {error && <p className="aviso-error" role="alert">{error}</p>}
      <button className="btn-principal h-12 w-full" disabled={ocupado || codigo.length !== 6}>
        {ocupado ? "Revisando…" : "Entrar"}
      </button>
    </form>
  );
}
