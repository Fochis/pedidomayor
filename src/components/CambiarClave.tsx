"use client";

import { useState } from "react";
import { crearClienteNavegador } from "@/lib/supabase/cliente";

// Formulario para poner una contraseña nueva (sirve en el panel y después de recuperar la cuenta).
export default function CambiarClave({ alTerminar }: { alTerminar?: () => void }) {
  const [clave, setClave] = useState("");
  const [repetir, setRepetir] = useState("");
  const [ver, setVer] = useState(false);
  const [error, setError] = useState("");
  const [listo, setListo] = useState(false);
  const [guardando, setGuardando] = useState(false);

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setListo(false);
    if (clave.length < 8) return setError("Usa al menos 8 caracteres.");
    if (clave !== repetir) return setError("Las dos contraseñas no coinciden.");
    setGuardando(true);
    const { error } = await crearClienteNavegador().auth.updateUser({ password: clave });
    setGuardando(false);
    if (error) {
      if (/different from the old|same/i.test(error.message)) return setError("La contraseña nueva debe ser distinta a la anterior.");
      if (/weak|short/i.test(error.message)) return setError("Esa contraseña es muy débil. Mezcla letras, números y algún símbolo.");
      if (/session|expired|jwt/i.test(error.message)) return setError("Tu sesión venció. Vuelve a entrar e inténtalo otra vez.");
      return setError("No se pudo cambiar la contraseña. Inténtalo otra vez.");
    }
    setClave("");
    setRepetir("");
    setListo(true);
    alTerminar?.();
  }

  return (
    <form onSubmit={guardar} className="space-y-4">
      <label className="campo">
        Contraseña nueva <span className="font-normal">(mínimo 8 caracteres)</span>
        <input type={ver ? "text" : "password"} required minLength={8} value={clave} onChange={(e) => setClave(e.target.value)} autoComplete="new-password" />
      </label>
      <label className="campo">
        Repite la contraseña nueva
        <input type={ver ? "text" : "password"} required minLength={8} value={repetir} onChange={(e) => setRepetir(e.target.value)} autoComplete="new-password" />
      </label>
      <label className="flex items-center gap-2 text-sm text-suave">
        <input type="checkbox" className="accent-mag" checked={ver} onChange={(e) => setVer(e.target.checked)} /> Mostrar contraseñas
      </label>
      {error && <p className="aviso-error" role="alert">{error}</p>}
      {listo && <p className="aviso-ok" role="status">¡Listo! Tu contraseña se cambió. Guárdala en un lugar seguro.</p>}
      <button className="btn-principal w-full" disabled={guardando}>{guardando ? "Guardando…" : "Guardar contraseña nueva"}</button>
    </form>
  );
}
