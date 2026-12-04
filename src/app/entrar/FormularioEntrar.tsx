"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { crearClienteNavegador } from "@/lib/supabase/cliente";

function traducirError(mensaje: string) {
  if (/invalid login credentials/i.test(mensaje)) return "Correo o contraseña incorrectos.";
  if (/email not confirmed/i.test(mensaje)) return "Primero confirma tu correo: abre el mensaje que te enviamos y toca el enlace.";
  if (/already registered|already exists/i.test(mensaje)) return "Ese correo ya tiene cuenta. Toca «Ya tengo cuenta» para entrar.";
  if (/rate limit|too many/i.test(mensaje)) return "Demasiados intentos. Espera unos minutos y vuelve a probar.";
  if (/password/i.test(mensaje)) return "La contraseña debe tener al menos 6 caracteres.";
  return "Algo salió mal. Revisa tus datos e inténtalo otra vez.";
}

export default function FormularioEntrar({ confirmado }: { confirmado: boolean }) {
  const router = useRouter();
  const [modo, setModo] = useState<"registro" | "entrar">(confirmado ? "entrar" : "registro");
  const [correo, setCorreo] = useState("");
  const [clave, setClave] = useState("");
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");
  const [enviado, setEnviado] = useState(false);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setCargando(true);
    const supabase = crearClienteNavegador();
    if (modo === "registro") {
      const { data, error } = await supabase.auth.signUp({
        email: correo.trim(),
        password: clave,
        options: { emailRedirectTo: `${location.origin}/auth/confirmar` },
      });
      setCargando(false);
      if (error) return setError(traducirError(error.message));
      if (data.session) {
        router.replace("/panel");
        router.refresh();
      } else setEnviado(true);
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email: correo.trim(), password: clave });
      setCargando(false);
      if (error) return setError(traducirError(error.message));
      router.replace("/panel");
      router.refresh();
    }
  }

  if (enviado) {
    return (
      <div className="tarjeta space-y-3">
        <h2 className="font-display text-xl font-extrabold">Revisa tu correo 📩</h2>
        <p>
          Te enviamos un enlace a <b>{correo}</b>. Ábrelo y toca <b>«Confirm your mail»</b> para activar tu cuenta.
        </p>
        <p className="text-sm text-suave">¿No llega? Mira en Spam o Promociones.</p>
        <button className="btn-secundario" onClick={() => { setEnviado(false); setModo("entrar"); }}>
          Ya lo confirmé, quiero entrar
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {confirmado && <p className="aviso-ok">¡Correo confirmado! Ahora entra con tu correo y contraseña.</p>}
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-white p-1 shadow-sm" role="tablist">
        {(["registro", "entrar"] as const).map((m) => (
          <button
            key={m}
            role="tab"
            aria-selected={modo === m}
            onClick={() => { setModo(m); setError(""); }}
            className={`h-10 rounded-lg font-semibold ${modo === m ? "bg-mag text-white" : "text-suave"}`}
          >
            {m === "registro" ? "Crear cuenta" : "Ya tengo cuenta"}
          </button>
        ))}
      </div>
      <form onSubmit={enviar} className="tarjeta space-y-4">
        <label className="campo">
          Correo
          <input type="email" required value={correo} onChange={(e) => setCorreo(e.target.value)} autoComplete="email" inputMode="email" />
        </label>
        <label className="campo">
          Contraseña {modo === "registro" && <span className="font-normal">(mínimo 6 caracteres)</span>}
          <input
            type="password"
            required
            minLength={6}
            value={clave}
            onChange={(e) => setClave(e.target.value)}
            autoComplete={modo === "registro" ? "new-password" : "current-password"}
          />
        </label>
        {modo === "entrar" && (
          <Link href="/recuperar" className="-mt-2 block text-right text-sm font-semibold text-mag">¿Olvidaste tu contraseña?</Link>
        )}
        {error && <p className="aviso-error" role="alert">{error}</p>}
        <button className="btn-principal w-full" disabled={cargando}>
          {cargando ? "Un momento…" : modo === "registro" ? "Crear mi cuenta gratis" : "Entrar a mi panel"}
        </button>
      </form>
    </div>
  );
}
