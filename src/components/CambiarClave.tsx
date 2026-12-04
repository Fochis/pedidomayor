"use client";

import { useEffect, useState } from "react";
import { crearClienteNavegador } from "@/lib/supabase/cliente";
import { evaluarClave } from "@/lib/seguridad";
import CampoClave from "./CampoClave";
import CampoCodigo from "./CampoCodigo";
import { factorActivo, verificarCodigo } from "@/lib/dosPasos";

// Formulario para poner una contraseña nueva.
// En el panel (con `correo`) pide la contraseña actual; después de recuperar la cuenta, no.
export default function CambiarClave({ correo, alTerminar }: { correo?: string; alTerminar?: () => void }) {
  const [actual, setActual] = useState("");
  const [clave, setClave] = useState("");
  const [repetir, setRepetir] = useState("");
  const [error, setError] = useState("");
  const [listo, setListo] = useState(false);
  const [guardando, setGuardando] = useState(false);
  // Fase 30: si usa verificación en dos pasos, también pide el código
  const [conCodigo, setConCodigo] = useState(false);
  const [codigo, setCodigo] = useState("");
  useEffect(() => {
    if (correo) factorActivo(crearClienteNavegador()).then((f) => setConCodigo(!!f));
  }, [correo]);

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setListo(false);
    const { errores } = evaluarClave(clave, correo);
    if (errores.length) return setError(errores[0]);
    if (clave !== repetir) return setError("Las dos contraseñas no coinciden.");
    if (correo && clave === actual) return setError("La contraseña nueva debe ser distinta a la actual.");
    setGuardando(true);
    const supabase = crearClienteNavegador();

    // Confirmamos que quien cambia la contraseña es el dueño (por si dejó la sesión abierta en otro equipo)
    if (correo) {
      const { error } = await supabase.auth.signInWithPassword({ email: correo, password: actual });
      if (error) {
        setGuardando(false);
        return setError(/rate|too many/i.test(error.message) ? "Demasiados intentos. Espera unos minutos." : "Tu contraseña actual no es correcta.");
      }
      if (conCodigo) {
        const fallo = await verificarCodigo(supabase, codigo);
        if (fallo) {
          setGuardando(false);
          setCodigo("");
          return setError(fallo);
        }
      }
    }

    const { error } = await supabase.auth.updateUser({ password: clave });
    setGuardando(false);
    if (error) {
      if (/different from the old|same/i.test(error.message)) return setError("La contraseña nueva debe ser distinta a la anterior.");
      if (/weak|short|pwned/i.test(error.message)) return setError("Esa contraseña es muy débil. Usa al menos 8 caracteres con letras y números.");
      if (/session|expired|jwt/i.test(error.message)) return setError("Tu sesión venció. Vuelve a entrar e inténtalo otra vez.");
      return setError("No se pudo cambiar la contraseña. Inténtalo otra vez.");
    }
    setActual("");
    setClave("");
    setRepetir("");
    setCodigo("");
    setListo(true);
    alTerminar?.();
  }

  return (
    <form onSubmit={guardar} className="space-y-4">
      {correo && <CampoClave etiqueta="Contraseña actual" valor={actual} alCambiar={setActual} autoComplete="current-password" />}
      {correo && conCodigo && <CampoCodigo valor={codigo} alCambiar={setCodigo} />}
      <CampoClave etiqueta="Contraseña nueva" valor={clave} alCambiar={setClave} nueva correo={correo} autoComplete="new-password" />
      <CampoClave etiqueta="Repite la contraseña nueva" valor={repetir} alCambiar={setRepetir} autoComplete="new-password" />
      {error && <p className="aviso-error" role="alert">{error}</p>}
      {listo && <p className="aviso-ok" role="status">¡Listo! Tu contraseña se cambió. Guárdala en un lugar seguro.</p>}
      <button className="btn-principal w-full" disabled={guardando}>{guardando ? "Guardando…" : "Guardar contraseña nueva"}</button>
    </form>
  );
}
