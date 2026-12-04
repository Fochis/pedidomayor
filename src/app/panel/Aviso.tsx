"use client";

import { useRef, useState } from "react";

export function useAviso() {
  const [aviso, setAviso] = useState("");
  const t = useRef<ReturnType<typeof setTimeout>>(undefined);
  function mostrar(texto: string) {
    setAviso(texto);
    clearTimeout(t.current);
    t.current = setTimeout(() => setAviso(""), 2500);
  }
  return { aviso, mostrar };
}

// Mensajito flotante de confirmación
export default function Aviso({ texto }: { texto: string }) {
  if (!texto) return null;
  return (
    <p role="status" className="fixed bottom-20 left-1/2 z-40 -translate-x-1/2 rounded-full bg-ink px-4 py-2 text-sm font-semibold text-white shadow-lg lg:bottom-6">
      {texto}
    </p>
  );
}
