"use client";

import { useEffect, useState } from "react";
import { crearClienteNavegador } from "@/lib/supabase/cliente";
import CampoClave from "./CampoClave";
import CampoCodigo from "./CampoCodigo";
import { factorActivo, verificarCodigo } from "@/lib/dosPasos";

const PALABRA = "ELIMINAR";

// Borra la cuenta para siempre (derecho de cancelación). Pide la contraseña y escribir ELIMINAR.
// Dueño: se van la tienda, productos, pedidos, fotos, comprobantes y ayudantes.
// Ayudante: solo su cuenta; la tienda sigue igual.
export default function EliminarCuenta({ correo, esDueno }: { correo: string; esDueno: boolean }) {
  const [clave, setClave] = useState("");
  const [palabra, setPalabra] = useState("");
  const [error, setError] = useState("");
  const [borrando, setBorrando] = useState(false);
  const [conCodigo, setConCodigo] = useState(false);
  const [codigo, setCodigo] = useState("");
  useEffect(() => {
    factorActivo(crearClienteNavegador()).then((f) => setConCodigo(!!f));
  }, []);

  async function eliminar(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (palabra.trim().toUpperCase() !== PALABRA) return setError(`Escribe ${PALABRA} para confirmar.`);
    setBorrando(true);
    const supabase = crearClienteNavegador();

    // Confirmamos que es la persona dueña de la cuenta
    const { error: errClave } = await supabase.auth.signInWithPassword({ email: correo, password: clave });
    if (errClave) {
      setBorrando(false);
      return setError(/rate|too many/i.test(errClave.message) ? "Demasiados intentos. Espera unos minutos." : "Tu contraseña no es correcta.");
    }
    // Fase 30: con verificación en dos pasos, también el código
    if (conCodigo) {
      const fallo = await verificarCodigo(supabase, codigo);
      if (fallo) {
        setBorrando(false);
        setCodigo("");
        return setError(fallo);
      }
    }

    // Primero los archivos (fotos y comprobantes de pago), luego la cuenta
    const { data: archivos, error: errArchivos } = await supabase.rpc("archivos_de_mi_cuenta");
    if (errArchivos) {
      setBorrando(false);
      return setError("No se pudo eliminar tu cuenta. Inténtalo otra vez.");
    }
    for (const balde of ["fotos", "comprobantes"] as const) {
      const rutas: string[] = archivos?.[balde] ?? [];
      for (let i = 0; i < rutas.length; i += 100) {
        await supabase.storage.from(balde).remove(rutas.slice(i, i + 100));
      }
    }

    const { error: errCuenta } = await supabase.rpc("eliminar_mi_cuenta");
    if (errCuenta) {
      setBorrando(false);
      return setError("No se pudo eliminar tu cuenta. Inténtalo otra vez o escríbenos.");
    }
    await supabase.auth.signOut({ scope: "local" });
    window.location.href = "/";
  }

  return (
    <details className="rounded-xl border border-red-300 p-3">
      <summary className="cursor-pointer font-semibold text-red-700">Eliminar mi cuenta</summary>
      <form onSubmit={eliminar} className="mt-3 space-y-4">
        <div className="rounded-xl bg-red-50 p-3 text-sm text-red-900">
          {esDueno ? (
            <>
              <p className="font-semibold">Se borra todo y no se puede deshacer:</p>
              <p className="mt-1">tu tienda y su catálogo, productos, fotos, pedidos, comprobantes de pago, clientes y ayudantes.</p>
              <p className="mt-2">Si quieres guardar tus ventas, primero descárgalas en <b>Pedidos → Descargar Excel</b>.</p>
            </>
          ) : (
            <p>Se borra tu cuenta y dejas de ayudar en la tienda. La tienda y sus pedidos siguen igual. No se puede deshacer.</p>
          )}
        </div>
        <CampoClave etiqueta="Tu contraseña" valor={clave} alCambiar={setClave} autoComplete="current-password" />
        {conCodigo && <CampoCodigo valor={codigo} alCambiar={setCodigo} />}
        <label className="campo">
          Escribe {PALABRA} para confirmar
          <input value={palabra} onChange={(e) => setPalabra(e.target.value)} autoComplete="off" autoCapitalize="characters" />
        </label>
        {error && <p className="aviso-error" role="alert">{error}</p>}
        <button className="h-11 w-full rounded-xl bg-red-700 font-semibold text-white hover:bg-red-800 disabled:opacity-60" disabled={borrando || !clave}>
          {borrando ? "Eliminando…" : "Eliminar mi cuenta para siempre"}
        </button>
      </form>
    </details>
  );
}
