"use client";

import { useState } from "react";
import { crearClienteNavegador } from "@/lib/supabase/cliente";

export default function AceptarInvitacion({ codigo, tienda }: { codigo: string; tienda: string }) {
  const [estado, setEstado] = useState<"" | "uniendo">("");
  const [error, setError] = useState("");

  async function aceptar() {
    setEstado("uniendo");
    setError("");
    const { error } = await crearClienteNavegador().rpc("aceptar_invitacion", { p_codigo: codigo });
    if (error) {
      setEstado("");
      const m = error.message;
      if (m.includes("ya tienes tienda")) return setError("Tu cuenta ya tiene una tienda (o ya ayudas en otra). Para ayudar aquí, usa otra cuenta o deja la anterior.");
      if (m.includes("límite")) return setError("El equipo de esta tienda ya está completo. Avísale al dueño.");
      if (m.includes("vencida")) return setError("La invitación venció. Pide una nueva.");
      return setError("No se pudo aceptar. Inténtalo otra vez.");
    }
    try { localStorage.removeItem("pedidomayor:invitacion"); } catch {}
    window.location.href = "/panel";
  }

  return (
    <div className="space-y-2">
      <button className="btn-principal h-11 w-full" disabled={estado === "uniendo"} onClick={aceptar}>
        {estado === "uniendo" ? "Uniéndote…" : `Unirme a ${tienda}`}
      </button>
      {error && <p className="text-sm text-mag" role="alert">{error}</p>}
    </div>
  );
}
