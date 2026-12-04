"use client";

import { useEffect } from "react";

// Recuerda la invitación en este equipo: si la persona crea su cuenta y el correo de
// confirmación la lleva al panel, ahí le recordamos que tiene una invitación pendiente.
export default function GuardarPendiente({ codigo, activa }: { codigo: string; activa: boolean }) {
  useEffect(() => {
    try {
      if (activa) localStorage.setItem("pedidomayor:invitacion", JSON.stringify({ codigo, fecha: Date.now() }));
      else localStorage.removeItem("pedidomayor:invitacion");
    } catch {}
  }, [codigo, activa]);
  return null;
}
