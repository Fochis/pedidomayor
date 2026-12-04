"use client";

import { useEffect } from "react";

// Registra el service worker (solo en producción): permite instalar la app y mostrar "sin conexión".
export default function RegistrarSW() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);
  return null;
}
