"use client";

import DosPasos from "@/components/DosPasos";

// Al activar, la sesión ya quedó verificada: recarga para entrar a la administración
export default function ActivarAdmin() {
  return <DosPasos obligatoria alActivar={() => setTimeout(() => (window.location.href = "/admin"), 1200)} />;
}
