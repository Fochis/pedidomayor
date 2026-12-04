"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { crearClienteNavegador } from "@/lib/supabase/cliente";

// Botón para pedir el plan Pro: le aparece al administrador en su lista de tiendas.
export default function PedirPro({ solicitado }: { solicitado: string | null }) {
  const router = useRouter();
  const [estado, setEstado] = useState<"" | "enviando" | "error">("");

  if (solicitado) {
    return (
      <p className="rounded-xl bg-verde-claro p-3 text-sm text-verde" suppressHydrationWarning>
        ✓ Ya lo pediste el {new Date(solicitado).toLocaleDateString("es-PE", { day: "numeric", month: "long", timeZone: "America/Lima" })}. Lo activaremos pronto y te avisaremos.
      </p>
    );
  }

  async function pedir() {
    setEstado("enviando");
    const { error } = await crearClienteNavegador().rpc("pedir_plan_pro");
    if (error) return setEstado("error");
    setEstado("");
    router.refresh();
  }

  return (
    <>
      <button className="btn-principal h-11 w-full" disabled={estado === "enviando"} onClick={pedir}>
        {estado === "enviando" ? "Enviando…" : "Quiero el plan Pro"}
      </button>
      {estado === "error" && <p className="mt-2 text-sm text-mag" role="alert">No se pudo enviar. Revisa tu internet e inténtalo otra vez.</p>}
    </>
  );
}
