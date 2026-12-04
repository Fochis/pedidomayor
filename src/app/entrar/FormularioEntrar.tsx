"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { crearClienteNavegador } from "@/lib/supabase/cliente";
import { evaluarClave, limpiarFallos, normalizarCorreo, registrarFallo, segundosBloqueado } from "@/lib/seguridad";
import CampoClave from "@/components/CampoClave";
import { faltaCodigo } from "@/lib/dosPasos";

function traducirError(mensaje: string, modo: "registro" | "entrar") {
  if (/invalid login credentials/i.test(mensaje)) return "Correo o contraseña incorrectos.";
  if (/email not confirmed/i.test(mensaje)) return "Primero confirma tu correo: abre el mensaje que te enviamos y toca el enlace.";
  // No decimos si el correo existe o no (así nadie puede averiguar quién tiene cuenta).
  if (/already registered|already exists/i.test(mensaje)) return "No pudimos crear la cuenta con ese correo. Si ya tienes una, entra o recupera tu contraseña.";
  if (/rate limit|too many|security purposes/i.test(mensaje)) return "Demasiados intentos. Espera unos minutos y vuelve a probar.";
  if (/weak|pwned|password/i.test(mensaje) && modo === "registro") return "Esa contraseña no es segura. Usa al menos 8 caracteres con letras y números.";
  return "Algo salió mal. Revisa tus datos e inténtalo otra vez.";
}

export default function FormularioEntrar({ confirmado, siguiente = "/panel", inactivo = false }: { confirmado: boolean; siguiente?: string; inactivo?: boolean }) {
  const router = useRouter();
  const [modo, setModo] = useState<"registro" | "entrar">(confirmado || inactivo ? "entrar" : "registro");
  const [correo, setCorreo] = useState("");
  const [clave, setClave] = useState("");
  const [repetir, setRepetir] = useState("");
  const [acepta, setAcepta] = useState(false);
  const [trampa, setTrampa] = useState(""); // campo invisible: si un robot lo llena, no hacemos nada
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");
  const [enviado, setEnviado] = useState(false);
  const [espera, setEspera] = useState(0);

  // Cuenta regresiva si hubo demasiados intentos fallidos
  useEffect(() => {
    setEspera(segundosBloqueado());
    const t = setInterval(() => setEspera(segundosBloqueado()), 1000);
    return () => clearInterval(t);
  }, []);

  function cambiarModo(m: "registro" | "entrar") {
    setModo(m);
    setError("");
    setClave("");
    setRepetir("");
  }

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (trampa) return; // robot
    const email = normalizarCorreo(correo);
    const supabase = crearClienteNavegador();

    if (modo === "registro") {
      const { errores } = evaluarClave(clave, email);
      if (errores.length) return setError(errores[0]);
      if (clave !== repetir) return setError("Las dos contraseñas no coinciden.");
      if (!acepta) return setError("Para crear tu cuenta, confirma que eres mayor de edad y acepta los Términos de uso y la Política de privacidad.");
      setCargando(true);
      const { data, error } = await supabase.auth.signUp({
        email,
        password: clave,
        options: { emailRedirectTo: `${location.origin}/auth/confirmar${siguiente !== "/panel" ? `?siguiente=${encodeURIComponent(siguiente)}` : ""}` },
      });
      setCargando(false);
      if (error) return setError(traducirError(error.message, modo));
      // Supabase no avisa si el correo ya tiene cuenta: devuelve un usuario sin identidades y no envía correo
      if (data.user && data.user.identities?.length === 0) {
        cambiarModo("entrar");
        return setError("Ese correo ya tiene una cuenta. Entra con tu contraseña o toca “¿Olvidaste tu contraseña?”.");
      }
      if (data.session) {
        router.replace(siguiente);
        router.refresh();
      } else setEnviado(true);
      return;
    }

    if (segundosBloqueado() > 0) return;
    setCargando(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password: clave });
    setCargando(false);
    if (error) {
      if (/invalid login credentials/i.test(error.message)) {
        const fallos = registrarFallo();
        setEspera(segundosBloqueado());
        if (fallos >= 3 && fallos < 5) return setError(`Correo o contraseña incorrectos. Te quedan ${5 - fallos} intentos antes de tener que esperar.`);
      }
      return setError(traducirError(error.message, modo));
    }
    limpiarFallos();
    setClave("");
    // Fase 30: si usa verificación en dos pasos, falta escribir el código de su app
    if (await faltaCodigo(supabase)) {
      router.replace(`/entrar/verificar?siguiente=${encodeURIComponent(siguiente)}`);
      return;
    }
    router.replace(siguiente);
    router.refresh();
  }

  if (enviado) {
    return (
      <div className="tarjeta space-y-3">
        <h2 className="font-display text-xl font-extrabold">Revisa tu correo 📩</h2>
        <p>
          Te enviamos un enlace a <b>{normalizarCorreo(correo)}</b>. Ábrelo y toca el botón del mensaje para activar tu cuenta.
        </p>
        <p className="text-sm text-suave">¿No llega? Mira en Spam o Promociones.</p>
        <button className="btn-secundario" onClick={() => { setEnviado(false); cambiarModo("entrar"); }}>
          Ya lo confirmé, quiero entrar
        </button>
      </div>
    );
  }

  const bloqueado = modo === "entrar" && espera > 0;

  return (
    <div className="space-y-4">
      {inactivo && <p className="aviso-ok">Cerramos tu sesión porque no usaste el panel en 12 horas. Vuelve a entrar.</p>}
      {confirmado && <p className="aviso-ok">¡Correo confirmado! Ahora entra con tu correo y contraseña.</p>}
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-white p-1 shadow-sm" role="tablist">
        {(["registro", "entrar"] as const).map((m) => (
          <button
            key={m}
            role="tab"
            aria-selected={modo === m}
            onClick={() => cambiarModo(m)}
            className={`h-10 rounded-lg font-semibold ${modo === m ? "bg-mag text-white" : "text-suave"}`}
          >
            {m === "registro" ? "Crear cuenta" : "Ya tengo cuenta"}
          </button>
        ))}
      </div>
      <form onSubmit={enviar} className="tarjeta space-y-4">
        <label className="campo">
          Correo
          <input type="email" required maxLength={120} value={correo} onChange={(e) => setCorreo(e.target.value)} autoComplete="email" inputMode="email" />
        </label>

        <CampoClave
          etiqueta={modo === "registro" ? "Crea una contraseña" : "Contraseña"}
          valor={clave}
          alCambiar={setClave}
          nueva={modo === "registro"}
          correo={correo}
          autoComplete={modo === "registro" ? "new-password" : "current-password"}
        />
        {modo === "registro" && (
          <>
            <CampoClave etiqueta="Repite la contraseña" valor={repetir} alCambiar={setRepetir} autoComplete="new-password" />
            <p className="text-xs text-suave">Mínimo 8 caracteres, con letras y números. No uses la misma contraseña de tu correo o redes sociales.</p>
            <label className="flex items-start gap-2 text-sm text-ink">
              <input type="checkbox" required className="mt-1 accent-mag" checked={acepta} onChange={(e) => setAcepta(e.target.checked)} />
              <span>
                Soy mayor de edad y acepto los <Link href="/terminos" target="_blank" className="font-semibold text-mag underline">Términos de uso</Link> y la{" "}
                <Link href="/privacidad" target="_blank" className="font-semibold text-mag underline">Política de privacidad</Link>.
              </span>
            </label>
          </>
        )}

        {/* Campo trampa para robots: las personas no lo ven */}
        <div className="absolute -left-[9999px] h-0 w-0 overflow-hidden" aria-hidden="true">
          <label>
            No llenar
            <input tabIndex={-1} autoComplete="off" value={trampa} onChange={(e) => setTrampa(e.target.value)} name="sitio_web" />
          </label>
        </div>

        {modo === "entrar" && (
          <Link href="/recuperar" className="-mt-2 block text-right text-sm font-semibold text-mag">¿Olvidaste tu contraseña?</Link>
        )}
        {bloqueado && (
          <p className="aviso-error" role="alert">
            Por seguridad, espera <b>{espera} s</b> antes de volver a intentar. Si no recuerdas tu contraseña, recupérala.
          </p>
        )}
        {error && !bloqueado && <p className="aviso-error" role="alert">{error}</p>}
        <button className="btn-principal w-full" disabled={cargando || bloqueado}>
          {cargando ? "Un momento…" : modo === "registro" ? "Crear mi cuenta gratis" : "Entrar a mi panel"}
        </button>
        <p className="flex items-center justify-center gap-1.5 text-xs text-suave">
          <span aria-hidden="true">🔒</span> Conexión segura. Nunca te pediremos tu contraseña por WhatsApp.
        </p>
      </form>
    </div>
  );
}
