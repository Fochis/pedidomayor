"use client";

import Link from "next/link";
import { useState } from "react";
import { crearClienteNavegador } from "@/lib/supabase/cliente";
import { normalizarCorreo } from "@/lib/seguridad";

const ESPERA_KEY = "pedidomayor:ultimo-envio";

export default function FormularioRecuperar() {
  const [correo, setCorreo] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [enviado, setEnviado] = useState(false);
  const [error, setError] = useState("");

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    // Un enlace por minuto desde este navegador
    const restante = 60 - Math.floor((Date.now() - Number(localStorage.getItem(ESPERA_KEY) ?? 0)) / 1000);
    if (restante > 0) return setError(`Ya pediste un enlace. Espera ${restante} s para pedir otro.`);
    localStorage.setItem(ESPERA_KEY, String(Date.now()));
    setEnviando(true);
    const { error } = await crearClienteNavegador().auth.resetPasswordForEmail(normalizarCorreo(correo), {
      redirectTo: `${location.origin}/auth/confirmar?siguiente=/nueva-clave`,
    });
    setEnviando(false);
    if (error && /rate|too many|seconds/i.test(error.message)) {
      return setError("Ya enviamos un enlace hace poco. Espera unos minutos antes de pedir otro.");
    }
    // Por seguridad mostramos lo mismo exista o no la cuenta.
    setEnviado(true);
  }

  if (enviado) {
    return (
      <div className="space-y-3">
        <p className="aviso-ok">Si <b>{correo}</b> tiene una cuenta, te llegará un correo con el enlace en unos minutos.</p>
        <p className="text-sm text-suave">Ábrelo <b>en este mismo celular o computadora</b>. ¿No llega? Revisa Spam o Promociones.</p>
        <Link href="/entrar" className="btn-secundario grid place-items-center">Volver a entrar</Link>
      </div>
    );
  }

  return (
    <form onSubmit={enviar} className="space-y-4">
      <label className="campo">
        Correo
        <input type="email" required maxLength={120} value={correo} onChange={(e) => setCorreo(e.target.value)} autoComplete="email" inputMode="email" />
      </label>
      {error && <p className="aviso-error" role="alert">{error}</p>}
      <button className="btn-principal w-full" disabled={enviando}>{enviando ? "Enviando…" : "Enviarme el enlace"}</button>
      <Link href="/entrar" className="block text-center text-sm font-semibold text-mag">← Volver a entrar</Link>
    </form>
  );
}
