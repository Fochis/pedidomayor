"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { crearClienteNavegador } from "@/lib/supabase/cliente";
import CambiarClave from "@/components/CambiarClave";
import EliminarCuenta from "@/components/EliminarCuenta";
import DosPasos from "@/components/DosPasos";
import Aviso, { useAviso } from "../Aviso";

// "Mi cuenta" para un ayudante: su nombre, contraseña y salir de la tienda.
type Props = { tienda: string; correo: string; usuarioId: string; miNombre: string; miDni: string; miCelular: string };

export default function CuentaAyudante({ tienda, correo, usuarioId, miNombre, miDni, miCelular }: Props) {
  const router = useRouter();
  const supabase = crearClienteNavegador();
  const { aviso, mostrar } = useAviso();
  const [nombre, setNombre] = useState(miNombre);
  const [dni, setDni] = useState(miDni);
  const [celular, setCelular] = useState(miCelular);
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);
  const sinCambios = nombre.trim() === miNombre.trim() && dni === miDni && celular === miCelular;

  async function guardarDatos(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (nombre.trim().split(/\s+/).length < 2) return setError("Escribe tu nombre y apellido.");
    if (!/^\d{8}$/.test(dni)) return setError("El DNI debe tener 8 dígitos.");
    if (!/^9\d{8}$/.test(celular)) return setError("El celular debe tener 9 dígitos y empezar con 9.");
    setGuardando(true);
    const { error } = await supabase
      .from("perfiles")
      .upsert({ usuario: usuarioId, nombre: nombre.trim(), dni, celular, actualizado: new Date().toISOString() });
    setGuardando(false);
    if (error) return setError("No se pudieron guardar tus datos. Inténtalo otra vez.");
    mostrar("Datos guardados ✅");
    router.refresh();
  }

  async function salir() {
    if (!confirm(`¿Dejar de ayudar en ${tienda}? Ya no podrás ver sus pedidos ni productos. El dueño puede invitarte de nuevo.`)) return;
    const { error } = await supabase.rpc("salir_de_tienda");
    if (error) return mostrar("No se pudo. Inténtalo otra vez.");
    window.location.href = "/panel";
  }

  return (
    <div className="contenedor max-w-2xl space-y-6 py-6 lg:py-10">
      <div>
        <p className="text-sm font-semibold text-suave">Configuración</p>
        <h1 className="font-display text-2xl font-extrabold sm:text-3xl">Mi cuenta</h1>
        <p className="mt-1 text-suave">Ayudas en <b>{tienda}</b>: puedes atender pedidos, productos y clientes. Los datos del negocio los cambia el dueño.</p>
      </div>
      <section className="tarjeta space-y-4">
        <form onSubmit={guardarDatos} className="space-y-3">
          <div>
            <h2 className="font-display text-lg font-extrabold">Tus datos</h2>
            <p className="text-xs text-suave">Los ve solo el dueño de {tienda}, para saber quién atiende sus pedidos. Nadie más los ve.</p>
          </div>
          <label className="campo">
            Nombre y apellido
            <input required maxLength={80} autoComplete="name" value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Ej.: María Quispe Mamani" />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="campo">
              DNI
              <input required inputMode="numeric" maxLength={8} value={dni} onChange={(e) => setDni(e.target.value.replace(/\D/g, ""))} placeholder="8 dígitos" />
            </label>
            <label className="campo">
              Celular
              <input required inputMode="numeric" maxLength={9} autoComplete="tel-national" value={celular} onChange={(e) => setCelular(e.target.value.replace(/\D/g, ""))} placeholder="9XX XXX XXX" />
            </label>
          </div>
          {error && <p className="aviso-error" role="alert">{error}</p>}
          <button className="btn-principal h-11 w-full" disabled={guardando || sinCambios}>{guardando ? "Guardando…" : "Guardar mis datos"}</button>
        </form>
        <div className="rounded-xl bg-crema p-3 text-sm">
          <p className="font-semibold text-suave">Correo para entrar</p>
          <p className="break-all">{correo}</p>
        </div>
        <details className="rounded-xl border border-linea p-3">
          <summary className="cursor-pointer font-semibold">Cambiar contraseña</summary>
          <div className="mt-3">
            <CambiarClave correo={correo} alTerminar={() => mostrar("Contraseña cambiada ✅")} />
          </div>
        </details>
        <details className="rounded-xl border border-linea p-3">
          <summary className="cursor-pointer font-semibold">Verificación en dos pasos 🔐</summary>
          <div className="mt-3">
            <DosPasos />
          </div>
        </details>
        <form action="/salir" method="post">
          <button className="h-11 w-full rounded-xl border border-mag/30 font-semibold text-mag hover:bg-mag/5">Cerrar sesión</button>
        </form>
        <button type="button" className="h-11 w-full rounded-xl text-sm font-semibold text-suave hover:bg-crema" onClick={salir}>Dejar de ayudar en esta tienda</button>
        <EliminarCuenta correo={correo} esDueno={false} />
      </section>
      <Aviso texto={aviso} />
    </div>
  );
}
