"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { crearClienteNavegador } from "@/lib/supabase/cliente";
import { SITIO } from "@/lib/sitio";
import Aviso, { useAviso } from "../Aviso";

export type Miembro = { usuario: string; correo: string; creado: string; nombre: string | null; dni: string | null; celular: string | null };
export type Invitacion = { id: string; correo: string; codigo: string; expira: string };

const fecha = (iso: string) => new Date(iso).toLocaleDateString("es-PE", { day: "numeric", month: "long", timeZone: "America/Lima" });

type Props = { tienda: string; miembros: Miembro[]; invitaciones: Invitacion[]; limite: number; plan: string; esGratis: boolean };

export default function Equipo({ tienda, miembros, invitaciones, limite, plan, esGratis }: Props) {
  const router = useRouter();
  const supabase = crearClienteNavegador();
  const { aviso, mostrar } = useAviso();
  const [correo, setCorreo] = useState("");
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);

  const vigentes = invitaciones.filter((i) => new Date(i.expira).getTime() > Date.now());
  const usados = miembros.length + vigentes.length;
  const enlace = (i: Invitacion) => `${SITIO}/unirse/${i.codigo}`;
  const mensaje = (i: Invitacion) =>
    `Hola, te invito a ayudarme con los pedidos de ${tienda} en PedidoMayor. Entra a este enlace con tu correo ${i.correo} (si no tienes cuenta, créala con ese correo): ${enlace(i)}`;

  async function invitar(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const c = correo.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(c)) return setError("Escribe un correo válido.");
    setOcupado(true);
    const { error } = await supabase.rpc("crear_invitacion", { p_correo: c });
    setOcupado(false);
    if (error) {
      const m = error.message;
      if (m.includes("límite")) return setError(`Tu plan ${plan} permite ${limite} ${limite === 1 ? "ayudante" : "ayudantes"}.`);
      if (m.includes("propio")) return setError("Ese es tu propio correo.");
      if (m.includes("ya es parte")) return setError("Esa persona ya es parte de tu equipo.");
      return setError("No se pudo crear la invitación. Inténtalo otra vez.");
    }
    setCorreo("");
    mostrar("Invitación lista ✅ Envíale el enlace");
    router.refresh();
  }

  async function copiar(i: Invitacion) {
    try {
      await navigator.clipboard.writeText(mensaje(i));
      mostrar("Mensaje copiado ✅");
    } catch {
      mostrar("No se pudo copiar");
    }
  }

  async function cancelar(i: Invitacion) {
    const { error } = await supabase.rpc("cancelar_invitacion", { p_id: i.id });
    if (error) return mostrar("No se pudo cancelar");
    mostrar("Invitación cancelada");
    router.refresh();
  }

  async function quitar(m: Miembro) {
    if (!confirm(`¿Quitar a ${m.correo} de tu equipo? Ya no podrá ver tus pedidos ni productos.`)) return;
    const { error } = await supabase.rpc("quitar_miembro", { p_usuario: m.usuario });
    if (error) return mostrar("No se pudo quitar");
    mostrar("Ayudante quitado");
    router.refresh();
  }

  return (
    <div className="contenedor max-w-3xl space-y-6 py-6 lg:py-10">
      <div>
        <p className="text-sm font-semibold text-suave">Configuración</p>
        <h1 className="font-display text-2xl font-extrabold sm:text-3xl">Tu equipo</h1>
        <p className="mt-1 text-suave">
          Invita a quien te ayuda con la tienda. Cada uno entra con su propia cuenta y puede atender <b>pedidos, productos y clientes</b>.
          Los datos del negocio, el diseño, el plan y el equipo solo los cambias tú.
        </p>
      </div>

      <section className="tarjeta space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-lg font-extrabold">Invitar a un ayudante</h2>
          <span className="text-sm text-suave">{usados} de {limite} en tu plan {plan}</span>
        </div>
        {usados >= limite ? (
          <p className="rounded-xl bg-corn-claro p-3 text-sm text-cafe">
            Ya usaste {limite === 1 ? "tu lugar" : `tus ${limite} lugares`} para ayudantes.
            {esGratis ? <> Con el plan Pro puedes tener hasta 5. <Link href="/panel/plan" className="font-semibold underline">Ver planes</Link></> : " Quita a alguien o cancela una invitación para invitar a otra persona."}
          </p>
        ) : (
          <form onSubmit={invitar} className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <label className="campo flex-1">
              Correo de tu ayudante
              <input type="email" inputMode="email" autoComplete="off" value={correo} onChange={(e) => setCorreo(e.target.value)} placeholder="ayudante@gmail.com" />
            </label>
            <button className="btn-principal h-11 px-5" disabled={ocupado}>{ocupado ? "Creando…" : "Crear invitación"}</button>
          </form>
        )}
        {error && <p className="text-sm text-mag" role="alert">{error}</p>}
        <p className="text-xs text-suave">Te damos un enlace para enviarle por WhatsApp. Vence en 7 días. Tu ayudante debe entrar con ese mismo correo.</p>
      </section>

      {vigentes.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-display text-lg font-extrabold">Invitaciones por aceptar</h2>
          {vigentes.map((i) => (
            <div key={i.id} className="tarjeta space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="break-all font-semibold">{i.correo}</p>
                <span className="text-xs text-suave" suppressHydrationWarning>Vence el {fecha(i.expira)}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                <a className="flex h-10 items-center rounded-xl bg-wa px-4 text-sm font-semibold text-white" href={`https://wa.me/?text=${encodeURIComponent(mensaje(i))}`} target="_blank" rel="noreferrer">
                  Enviar por WhatsApp
                </a>
                <button className="btn-secundario h-10 px-4 text-sm" onClick={() => copiar(i)}>Copiar mensaje</button>
                <button className="h-10 rounded-xl px-3 text-sm font-semibold text-suave hover:bg-crema" onClick={() => cancelar(i)}>Cancelar</button>
              </div>
            </div>
          ))}
        </section>
      )}

      <section className="space-y-3">
        <h2 className="font-display text-lg font-extrabold">Ayudantes</h2>
        {miembros.length === 0 ? (
          <p className="tarjeta py-6 text-center text-suave">Todavía no tienes ayudantes.</p>
        ) : (
          miembros.map((m) => (
            <div key={m.usuario} className="tarjeta flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1 space-y-2">
                <div>
                  <p className="font-semibold">{m.nombre || "Sin nombre todavía"}</p>
                  <p className="text-xs text-suave" suppressHydrationWarning>Ayudante desde el {fecha(m.creado)}</p>
                </div>
                <dl className="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[auto_1fr]">
                  <dt className="text-suave">DNI</dt>
                  <dd className="font-semibold">{m.dni ?? "—"}</dd>
                  <dt className="text-suave">Correo</dt>
                  <dd className="break-all font-semibold">{m.correo}</dd>
                  <dt className="text-suave">Celular</dt>
                  <dd className="font-semibold">
                    {m.celular ? (
                      <a className="text-mag underline" href={`https://wa.me/51${m.celular}`} target="_blank" rel="noreferrer">
                        {m.celular.replace(/(\d{3})(\d{3})(\d{3})/, "$1 $2 $3")}
                      </a>
                    ) : "—"}
                  </dd>
                </dl>
                {(!m.dni || !m.celular || !m.nombre) && (
                  <p className="rounded-lg bg-corn-claro p-2 text-xs text-cafe">Aún no completó sus datos. Se le pide al entrar a su panel.</p>
                )}
              </div>
              <button className="h-10 rounded-xl border border-mag/30 px-4 text-sm font-semibold text-mag hover:bg-mag/5" onClick={() => quitar(m)}>Quitar</button>
            </div>
          ))
        )}
      </section>
      <Aviso texto={aviso} />
    </div>
  );
}
