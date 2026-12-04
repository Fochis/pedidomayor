"use client";

import { refrescarCatalogo } from "@/lib/refrescarCatalogo";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { crearClienteNavegador } from "@/lib/supabase/cliente";
import { AGENCIAS_OPCIONES, PAGOS_OPCIONES, type FilaSucursal, type FilaTienda } from "@/lib/db";
import { CIUDADES } from "@/lib/tiendas";
import { comprimirFoto, rutaDeFoto } from "@/lib/fotos";
import CambiarClave from "@/components/CambiarClave";
import EliminarCuenta from "@/components/EliminarCuenta";
import DosPasos from "@/components/DosPasos";
import Aviso, { useAviso } from "../Aviso";
import TarjetaLink from "../TarjetaLink";
import { armarTema, variablesTema } from "@/lib/tema";
import { resumirSemana, semanaVacia, semanaValida, type Semana } from "@/lib/horario";
import EditorHorario from "./EditorHorario";
import EditorUbicacion, { sucursalVacia, type Sucursal, type Ubicacion } from "./EditorUbicacion";

type Props = { tienda: FilaTienda; correo: string; usuarioId: string; miNombre: string; sucursales: FilaSucursal[] };

const aPunto = (lat: unknown, lng: unknown) => (lat != null && lng != null ? { lat: Number(lat), lng: Number(lng) } : null);

function sucursalesIniciales(tienda: FilaTienda, filas: FilaSucursal[]): Sucursal[] {
  if (filas.length)
    return filas.map((s) => ({ nombre: s.nombre ?? "", direccion: s.direccion, referencia: s.referencia ?? "", punto: aPunto(s.lat, s.lng) }));
  if (tienda.direccion)
    return [{ nombre: "", direccion: tienda.direccion, referencia: tienda.referencia ?? "", punto: aPunto(tienda.ubicacion_lat, tienda.ubicacion_lng) }];
  return [sucursalVacia()];
}

const alternar = (lista: string[], valor: string) => (lista.includes(valor) ? lista.filter((x) => x !== valor) : [...lista, valor]);

export default function FormularioPerfil({ tienda, correo, usuarioId, miNombre, sucursales }: Props) {
  const router = useRouter();
  const supabase = crearClienteNavegador();
  const { aviso, mostrar } = useAviso();

  const [nombre, setNombre] = useState(tienda.nombre);
  const [descripcion, setDescripcion] = useState(tienda.descripcion);
  const [ciudad, setCiudad] = useState(tienda.ciudad ?? "");
  const [semana, setSemana] = useState<Semana>(semanaValida(tienda.horario_semana) ? tienda.horario_semana : semanaVacia());
  const [mostrarHorario, setMostrarHorario] = useState(!!tienda.horario_semana || !!tienda.horario);
  const horario = mostrarHorario ? resumirSemana(semana) : "";
  const [ubicacion, setUbicacion] = useState<Ubicacion>(() => ({
    tipo: tienda.tipo_local ?? (tienda.direccion ? "fisica" : "virtual"),
    sucursales: sucursalesIniciales(tienda, sucursales),
  }));
  const [ruc, setRuc] = useState(tienda.ruc ?? "");
  const [celular, setCelular] = useState(tienda.whatsapp.slice(2));
  const [pagos, setPagos] = useState(tienda.pagos);
  const [agencias, setAgencias] = useState(tienda.agencias);
  const [logo, setLogo] = useState<File | null>(null);
  const [vistaLogo, setVistaLogo] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);

  const [duenio, setDuenio] = useState(miNombre);
  const [guardandoNombre, setGuardandoNombre] = useState(false);
  const [avisar, setAvisar] = useState(tienda.avisar_pedidos !== false);
  const [guardandoAviso, setGuardandoAviso] = useState(false);
  const [diasCancelar, setDiasCancelar] = useState<number | null>(tienda.cancelar_sin_pago_dias === undefined ? 3 : tienda.cancelar_sin_pago_dias);

  useEffect(() => {
    if (!logo) return setVistaLogo(null);
    const url = URL.createObjectURL(logo);
    setVistaLogo(url);
    return () => URL.revokeObjectURL(url);
  }, [logo]);

  const logoActual = vistaLogo ?? tienda.logo_url;
  const tema = armarTema({ principal: tienda.color_principal, acento: tienda.color_acento, fondo: tienda.color_fondo, cabecera: tienda.estilo_cabecera });
  const inicial = (nombre.trim()[0] ?? "T").toUpperCase();

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const numero = celular.replace(/\D/g, "");
    const rucLimpio = ruc.replace(/\D/g, "");
    if (nombre.trim().length < 2) return setError("Escribe el nombre de tu negocio.");
    if (!/^9\d{8}$/.test(numero)) return setError("El WhatsApp debe tener 9 dígitos y empezar con 9.");
    if (mostrarHorario && !semanaValida(semana)) return setError("Revisa el horario: la hora de cierre debe ser después de la de apertura.");
    const fisica = ubicacion.tipo === "fisica";
    const locales = ubicacion.sucursales;
    if (fisica && !locales.length) return setError("Agrega al menos una dirección de tu tienda física.");
    const sinDireccion = fisica ? locales.findIndex((s) => s.direccion.trim().length < 5) : -1;
    if (sinDireccion >= 0)
      return setError(locales.length > 1 ? `Escribe la dirección de la sucursal ${sinDireccion + 1}.` : "Escribe la dirección de tu tienda física.");
    if (rucLimpio && !/^(10|15|17|20)\d{9}$/.test(rucLimpio)) return setError("El RUC debe tener 11 dígitos y empezar con 10, 15, 17 o 20.");
    if (!pagos.length) return setError("Elige al menos una forma de pago.");
    if (!agencias.length) return setError("Elige al menos una agencia de envío.");

    setGuardando(true);
    let logoUrl = tienda.logo_url;
    if (logo) {
      try {
        const foto = await comprimirFoto(logo, 400);
        const ruta = `${usuarioId}/logo-${crypto.randomUUID()}.jpg`;
        const subida = await supabase.storage.from("fotos").upload(ruta, foto, { contentType: "image/jpeg" });
        if (subida.error) throw subida.error;
        logoUrl = supabase.storage.from("fotos").getPublicUrl(ruta).data.publicUrl;
      } catch {
        setGuardando(false);
        return setError("No se pudo subir el logo. Prueba con una imagen JPG o PNG.");
      }
    }

    const { error } = await supabase
      .from("tiendas")
      .update({
        nombre: nombre.trim(),
        descripcion: descripcion.trim(),
        ciudad: ciudad.trim() || null,
        horario: horario || null,
        horario_semana: mostrarHorario ? semana : null,
        tipo_local: ubicacion.tipo,
        ruc: rucLimpio || null,
        whatsapp: `51${numero}`,
        pagos,
        agencias,
        logo_url: logoUrl,
      })
      .eq("id", tienda.id);
    // Sucursales: se guardan todas juntas (la primera también queda como dirección principal)
    const resSucursales = error
      ? null
      : await supabase.rpc("guardar_sucursales", {
          p: fisica
            ? locales.map((s) => ({
                nombre: locales.length > 1 ? s.nombre.trim() : "",
                direccion: s.direccion.trim(),
                referencia: s.referencia.trim(),
                lat: s.punto?.lat ?? null,
                lng: s.punto?.lng ?? null,
              }))
            : [],
        });
    setGuardando(false);
    if (error) return setError("No se pudo guardar. Revisa los datos e inténtalo otra vez.");
    if (resSucursales?.error) return setError("Se guardó el perfil, pero no las direcciones. Revísalas e inténtalo otra vez.");

    const anterior = rutaDeFoto(tienda.logo_url);
    if (logo && anterior) await supabase.storage.from("fotos").remove([anterior]);
    setLogo(null);
    mostrar("Perfil del negocio guardado ✅");
    router.refresh();
    refrescarCatalogo();
  }

  async function quitarLogo() {
    if (!tienda.logo_url || !confirm("¿Quitar el logo de tu tienda?")) return;
    const { error } = await supabase.from("tiendas").update({ logo_url: null }).eq("id", tienda.id);
    if (error) return mostrar("No se pudo quitar el logo");
    const ruta = rutaDeFoto(tienda.logo_url);
    if (ruta) await supabase.storage.from("fotos").remove([ruta]);
    mostrar("Logo quitado");
    router.refresh();
    refrescarCatalogo();
  }

  async function cerrarTodo() {
    if (!confirm("¿Cerrar tu sesión en todos los equipos (incluido este)?")) return;
    await supabase.auth.signOut({ scope: "global" });
    window.location.href = "/entrar";
  }

  async function cambiarAviso(valor: boolean) {
    setAvisar(valor);
    setGuardandoAviso(true);
    const { error } = await supabase.from("tiendas").update({ avisar_pedidos: valor }).eq("id", tienda.id);
    setGuardandoAviso(false);
    if (error) {
      setAvisar(!valor);
      return mostrar("No se pudo guardar el aviso");
    }
    mostrar(valor ? "Te avisaremos por correo ✅" : "Avisos por correo apagados");
    router.refresh();
    refrescarCatalogo();
  }

  async function cambiarDiasCancelar(valor: number | null) {
    const antes = diasCancelar;
    setDiasCancelar(valor);
    setGuardandoAviso(true);
    const { error } = await supabase.from("tiendas").update({ cancelar_sin_pago_dias: valor }).eq("id", tienda.id);
    setGuardandoAviso(false);
    if (error) {
      setDiasCancelar(antes);
      return mostrar("No se pudo guardar");
    }
    mostrar(valor ? `Los pedidos sin pagar se cancelarán solos a los ${valor} ${valor === 1 ? "día" : "días"}` : "Los pedidos sin pagar ya no se cancelan solos");
    router.refresh();
  }

  async function guardarNombre(e: React.FormEvent) {
    e.preventDefault();
    setGuardandoNombre(true);
    const { error } = await supabase.from("perfiles").upsert({ usuario: usuarioId, nombre: duenio.trim() || null, actualizado: new Date().toISOString() });
    setGuardandoNombre(false);
    if (error) return mostrar("No se pudo guardar tu nombre");
    mostrar("Nombre guardado ✅");
    router.refresh();
    refrescarCatalogo();
  }

  return (
    <div className="contenedor space-y-6 py-6 lg:py-10">
      <div>
        <p className="text-sm font-semibold text-suave">Configuración</p>
        <h1 className="font-display text-2xl font-extrabold sm:text-3xl">Perfil</h1>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_400px] xl:items-start">
        <form onSubmit={guardar} className="space-y-6">
          <section className="tarjeta space-y-5 sm:p-6">
            <div>
              <h2 className="font-display text-lg font-extrabold">Datos del negocio</h2>
              <p className="text-sm text-suave">Esto lo ven tus clientes en tu catálogo.</p>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              {logoActual ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={logoActual} alt="Logo de la tienda" className="h-20 w-20 rounded-2xl border border-linea object-cover" />
              ) : (
                <span className="grid h-20 w-20 place-items-center rounded-2xl bg-corn font-display text-3xl font-extrabold text-ink">{inicial}</span>
              )}
              <div className="flex flex-wrap gap-2">
                <label className="btn-secundario grid cursor-pointer place-items-center text-sm">
                  {logoActual ? "Cambiar logo" : "Subir logo"}
                  <input type="file" accept="image/*" className="sr-only" onChange={(e) => setLogo(e.target.files?.[0] ?? null)} />
                </label>
                {tienda.logo_url && !logo && (
                  <button type="button" className="h-11 rounded-xl px-3 text-sm font-semibold text-suave hover:bg-crema" onClick={quitarLogo}>Quitar</button>
                )}
              </div>
              <p className="w-full text-xs text-suave">Una imagen cuadrada se ve mejor. Si no subes logo, mostramos la inicial de tu tienda.</p>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <label className="campo">
                Nombre del negocio
                <input required minLength={2} maxLength={60} value={nombre} onChange={(e) => setNombre(e.target.value)} />
              </label>
              <label className="campo">
                WhatsApp para pedidos
                <div className="flex items-center overflow-hidden rounded-xl border border-linea bg-white">
                  <span className="pl-3 text-sm font-normal text-suave">+51</span>
                  <input className="!border-0 !px-2" inputMode="numeric" value={celular} onChange={(e) => setCelular(e.target.value.replace(/[^\d ]/g, ""))} />
                </div>
              </label>
              <label className="campo md:col-span-2">
                Frase debajo del nombre
                <input maxLength={120} value={descripcion} onChange={(e) => setDescripcion(e.target.value)} placeholder="Ej.: Ropa por mayor para damas y niños · envíos a todo el Perú" />
              </label>
              <label className="campo">
                Ciudad
                <input list="ciudades" maxLength={40} value={ciudad} onChange={(e) => setCiudad(e.target.value)} placeholder="Ej.: Lima" />
                <datalist id="ciudades">{CIUDADES.map((c) => <option key={c} value={c} />)}</datalist>
              </label>
              <label className="campo">
                RUC <span className="font-normal">(opcional)</span>
                <input inputMode="numeric" maxLength={11} value={ruc} onChange={(e) => setRuc(e.target.value.replace(/\D/g, ""))} placeholder="11 dígitos" />
              </label>
              <EditorHorario semana={semana} alCambiar={setSemana} mostrar={mostrarHorario} alMostrar={setMostrarHorario} anterior={tienda.horario_semana ? null : tienda.horario} />
              <EditorUbicacion valor={ubicacion} alCambiar={setUbicacion} ciudad={ciudad} alCiudad={setCiudad} />
            </div>
          </section>

          <section className="tarjeta space-y-5 sm:p-6">
            <h2 className="font-display text-lg font-extrabold">Pagos y envíos</h2>
            <fieldset className="campo">
              <legend className="mb-2">Formas de pago que aceptas</legend>
              <div className="flex flex-wrap gap-2">
                {PAGOS_OPCIONES.map((p) => (
                  <label key={p} className={`flex h-10 cursor-pointer items-center gap-2 rounded-xl border px-3 font-normal text-ink ${pagos.includes(p) ? "border-mag bg-mag/5" : "border-linea"}`}>
                    <input type="checkbox" className="accent-mag" checked={pagos.includes(p)} onChange={() => setPagos(alternar(pagos, p))} />
                    {p}
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset className="campo">
              <legend className="mb-2">Agencias con las que envías</legend>
              <div className="flex flex-wrap gap-2">
                {AGENCIAS_OPCIONES.map((a) => (
                  <label key={a} className={`flex h-10 cursor-pointer items-center gap-2 rounded-xl border px-3 font-normal text-ink ${agencias.includes(a) ? "border-mag bg-mag/5" : "border-linea"}`}>
                    <input type="checkbox" className="accent-mag" checked={agencias.includes(a)} onChange={() => setAgencias(alternar(agencias, a))} />
                    {a}
                  </label>
                ))}
              </div>
            </fieldset>
          </section>

          {error && <p className="aviso-error" role="alert">{error}</p>}
          <div className="sticky bottom-20 z-10 lg:bottom-4">
            <button className="btn-principal w-full shadow-lg md:w-auto md:px-10" disabled={guardando}>{guardando ? "Guardando…" : "Guardar cambios"}</button>
          </div>
        </form>

        <aside className="space-y-6">
          {/* Vista previa */}
          <section className="overflow-hidden rounded-2xl bg-white shadow-sm">
            <p className="px-4 pt-4 text-xs font-bold uppercase tracking-wide text-suave">Así te ven tus clientes</p>
            <div className={`m-4 rounded-2xl p-4 text-white ${tema.cabecera === "degradado" ? "bg-gradient-to-br from-mag to-mag-oscuro" : "bg-mag"}`} style={variablesTema(tema)}>
              <div className="flex items-center gap-3">
                {logoActual ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={logoActual} alt="" className="h-12 w-12 rounded-xl bg-white object-cover" />
                ) : (
                  <span className="grid h-12 w-12 place-items-center rounded-xl bg-corn font-display text-xl font-extrabold text-ink">{inicial}</span>
                )}
                <div className="min-w-0">
                  <p className="truncate font-display text-lg font-extrabold">{nombre || "Tu tienda"}</p>
                  <p className="line-clamp-2 text-sm text-white/80">{descripcion || "Tu frase aparecerá aquí"}</p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {ciudad && <span className="chip">📍 {ciudad}</span>}
                {horario && <span className="chip">🕘 {horario}</span>}
                {pagos.slice(0, 3).map((p) => <span key={p} className="chip">{p}</span>)}
              </div>
            </div>
          </section>

          <TarjetaLink slug={tienda.slug} />

          <section className="tarjeta space-y-4">
            <h2 className="font-display text-lg font-extrabold">Tu cuenta</h2>
            <form onSubmit={guardarNombre} className="space-y-2">
              <label className="campo">
                Tu nombre
                <input maxLength={80} value={duenio} onChange={(e) => setDuenio(e.target.value)} placeholder="Para saludarte en tu panel" />
              </label>
              <p className="text-xs text-suave">Es privado: no aparece en tu catálogo.</p>
              <button className="btn-secundario h-10 text-sm" disabled={guardandoNombre || duenio.trim() === miNombre.trim()}>
                {guardandoNombre ? "Guardando…" : "Guardar nombre"}
              </button>
            </form>
            <div className="rounded-xl bg-crema p-3 text-sm">
              <p className="font-semibold text-suave">Correo para entrar</p>
              <p className="break-all">{correo}</p>
            </div>
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-linea p-3">
              <input type="checkbox" className="mt-1 h-5 w-5 accent-mag" checked={avisar} disabled={guardandoAviso} onChange={(e) => cambiarAviso(e.target.checked)} />
              <span>
                <span className="block font-semibold">Avisarme por correo cuando llegue un pedido</span>
                <span className="block text-xs text-suave">Te enviamos el detalle del pedido a tu correo para entrar. Revisa también la carpeta de spam la primera vez.</span>
              </span>
            </label>
            <label className="campo rounded-xl border border-linea p-3">
              <span className="font-semibold">Cancelar solos los pedidos sin pagar</span>
              <select
                value={diasCancelar ?? "nunca"}
                disabled={guardandoAviso}
                onChange={(e) => cambiarDiasCancelar(e.target.value === "nunca" ? null : Number(e.target.value))}
              >
                {[1, 2, 3, 5, 7, 15].map((d) => (
                  <option key={d} value={d}>
                    Después de {d} {d === 1 ? "día" : "días"}{d === 3 ? " (recomendado)" : ""}
                  </option>
                ))}
                {diasCancelar != null && ![1, 2, 3, 5, 7, 15].includes(diasCancelar) && <option value={diasCancelar}>Después de {diasCancelar} días</option>}
                <option value="nunca">Nunca</option>
              </select>
              <span className="block text-xs font-normal text-suave">
                Cada pedido aparta su stock. Si el cliente no paga en ese tiempo, el pedido se cancela y las unidades vuelven al catálogo.
                Los pedidos con comprobante de pago subido no se cancelan solos.
              </span>
            </label>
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
            <div className="rounded-xl border border-linea p-3">
              <p className="font-semibold">¿Entraste desde otro celular o una cabina?</p>
              <p className="mt-1 text-xs text-suave">Cierra tu sesión en todos los equipos donde hayas entrado. Tendrás que volver a entrar aquí también.</p>
              <button type="button" className="btn-secundario mt-2 h-10 w-full text-sm" onClick={cerrarTodo}>Cerrar sesión en todos los equipos</button>
            </div>
            <EliminarCuenta correo={correo} esDueno />
          </section>
        </aside>
      </div>
      <Aviso texto={aviso} />
    </div>
  );
}
