"use client";

import { useEffect, useState } from "react";
import { crearClienteNavegador } from "@/lib/supabase/cliente";
import { factorActivo, limpiarPendientes } from "@/lib/dosPasos";
import CampoCodigo from "./CampoCodigo";

type Estado =
  | { paso: "cargando" }
  | { paso: "inactiva" }
  | { paso: "activando"; factorId: string; qr: string; clave: string }
  | { paso: "activa"; desde: string };

const fecha = (iso: string) => new Date(iso).toLocaleDateString("es-PE", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Lima" });

// Activar o desactivar la verificación en dos pasos (fase 30).
// `obligatoria`: el administrador no la puede apagar.
export default function DosPasos({ obligatoria = false, alActivar }: { obligatoria?: boolean; alActivar?: () => void }) {
  const [supabase] = useState(crearClienteNavegador);
  const [estado, setEstado] = useState<Estado>({ paso: "cargando" });
  const [codigo, setCodigo] = useState("");
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    factorActivo(supabase).then((f) => setEstado(f ? { paso: "activa", desde: f.created_at } : { paso: "inactiva" }));
  }, [supabase]);

  async function empezar() {
    setError("");
    setOcupado(true);
    await limpiarPendientes(supabase);
    const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: `PedidoMayor ${Date.now()}`, issuer: "PedidoMayor" });
    setOcupado(false);
    if (error || !data) return setError("No se pudo empezar. Recarga la página e inténtalo otra vez.");
    setCodigo("");
    setEstado({ paso: "activando", factorId: data.id, qr: data.totp.qr_code, clave: data.totp.secret });
  }

  async function confirmar(e: React.FormEvent) {
    e.preventDefault();
    if (estado.paso !== "activando") return;
    setError("");
    setOcupado(true);
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: estado.factorId, code: codigo });
    setOcupado(false);
    if (error) return setError("El código no es correcto o ya cambió. Escribe el que aparece ahora en tu app.");
    setEstado({ paso: "activa", desde: new Date().toISOString() });
    alActivar?.();
  }

  async function cancelar() {
    if (estado.paso === "activando") await supabase.auth.mfa.unenroll({ factorId: estado.factorId });
    setError("");
    setEstado({ paso: "inactiva" });
  }

  async function desactivar() {
    if (!confirm("¿Desactivar la verificación en dos pasos? Tu cuenta quedará protegida solo con la contraseña.")) return;
    setError("");
    setOcupado(true);
    const f = await factorActivo(supabase);
    const { error } = f ? await supabase.auth.mfa.unenroll({ factorId: f.id }) : { error: null };
    setOcupado(false);
    if (error) return setError("No se pudo desactivar. Cierra sesión, vuelve a entrar con tu código e inténtalo otra vez.");
    setEstado({ paso: "inactiva" });
  }

  if (estado.paso === "cargando") return <p className="text-sm text-suave">Revisando…</p>;

  if (estado.paso === "activa") {
    return (
      <div className="space-y-3">
        <p className="aviso-ok">✅ Activada desde el {fecha(estado.desde)}. Al entrar te pediremos el código de tu app.</p>
        {obligatoria ? (
          <p className="text-xs text-suave">En la cuenta de administración es obligatoria y no se puede apagar.</p>
        ) : (
          <button type="button" className="btn-secundario h-10 w-full text-sm" onClick={desactivar} disabled={ocupado}>
            Desactivar la verificación en dos pasos
          </button>
        )}
        {error && <p className="aviso-error" role="alert">{error}</p>}
      </div>
    );
  }

  if (estado.paso === "inactiva") {
    return (
      <div className="space-y-3 text-sm">
        <p>
          Además de tu contraseña, al entrar te pediremos un <b>código de 6 números</b> que cambia cada 30 segundos en una app de tu celular.
          Así, aunque alguien sepa tu contraseña, no puede entrar.
        </p>
        <p className="text-suave">Necesitas una app gratis: <b>Google Authenticator</b>, <b>Microsoft Authenticator</b> o <b>Authy</b>.</p>
        <button type="button" className="btn-principal h-11 w-full" onClick={empezar} disabled={ocupado}>
          {ocupado ? "Preparando…" : "Activar la verificación en dos pasos"}
        </button>
        {error && <p className="aviso-error" role="alert">{error}</p>}
      </div>
    );
  }

  return (
    <form onSubmit={confirmar} className="space-y-4 text-sm">
      <ol className="list-decimal space-y-2 pl-5">
        <li>Abre tu app de códigos y toca <b>+</b> (agregar cuenta).</li>
        <li>Escanea este código QR. Si estás en el mismo celular, elige <b>«Ingresar clave»</b> y copia la clave de abajo.</li>
        <li>Escribe el código de 6 números que te muestra la app.</li>
      </ol>
      <div className="flex justify-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={estado.qr} alt="Código QR para tu app de verificación" width={200} height={200} className="rounded-xl border border-linea bg-white p-2" />
      </div>
      <div className="rounded-xl bg-crema p-3">
        <p className="text-xs font-semibold text-suave">Clave para escribir a mano</p>
        <p className="break-all font-mono text-base">{estado.clave}</p>
        <button type="button" className="mt-1 text-xs font-semibold text-mag" onClick={() => navigator.clipboard?.writeText(estado.clave)}>Copiar clave</button>
      </div>
      <CampoCodigo valor={codigo} alCambiar={setCodigo} />
      {error && <p className="aviso-error" role="alert">{error}</p>}
      <div className="grid gap-2 sm:grid-cols-2">
        <button type="button" className="btn-secundario h-11" onClick={cancelar} disabled={ocupado}>Cancelar</button>
        <button className="btn-principal h-11" disabled={ocupado || codigo.length !== 6}>{ocupado ? "Revisando…" : "Activar"}</button>
      </div>
      <p className="text-xs text-suave">⚠️ Si pierdes tu celular no podrás entrar. Guarda la clave en un lugar seguro o escríbenos para recuperar tu cuenta.</p>
    </form>
  );
}
