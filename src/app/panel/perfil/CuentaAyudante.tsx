"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { crearClienteNavegador } from "@/lib/supabase/cliente";
import CambiarClave from "@/components/CambiarClave";
import EliminarCuenta from "@/components/EliminarCuenta";
import Aviso, { useAviso } from "../Aviso";

// "Mi cuenta" para un ayudante: su nombre, contraseña y salir de la tienda.
export default function CuentaAyudante({ tienda, correo, usuarioId, miNombre }: { tienda: string; correo: string; usuarioId: string; miNombre: string }) {
  const router = useRouter();
  const supabase = crearClienteNavegador();
  const { aviso, mostrar } = useAviso();
  const [nombre, setNombre] = useState(miNombre);
  const [guardando, setGuardando] = useState(false);

  async function guardarNombre(e: React.FormEvent) {
    e.preventDefault();
    setGuardando(true);
    const { error } = await supabase.from("perfiles").upsert({ usuario: usuarioId, nombre: nombre.trim() || null, actualizado: new Date().toISOString() });
    setGuardando(false);
    if (error) return mostrar("No se pudo guardar tu nombre");
    mostrar("Nombre guardado ✅");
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
        <form onSubmit={guardarNombre} className="space-y-2">
          <label className="campo">
            Tu nombre
            <input maxLength={80} value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Para saludarte en el panel" />
          </label>
          <button className="btn-secundario h-10 text-sm" disabled={guardando || nombre.trim() === miNombre.trim()}>{guardando ? "Guardando…" : "Guardar nombre"}</button>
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
