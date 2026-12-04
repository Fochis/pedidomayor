"use client";

import { useState } from "react";
import { mapaEmbebido } from "@/lib/horario";

export type Sucursal = { nombre: string; direccion: string; referencia: string; punto: { lat: number; lng: number } | null };
export type Ubicacion = { tipo: "virtual" | "fisica"; sucursales: Sucursal[] };

export const MAX_SUCURSALES = 10;
export const sucursalVacia = (): Sucursal => ({ nombre: "", direccion: "", referencia: "", punto: null });

type Props = { valor: Ubicacion; alCambiar: (u: Ubicacion) => void; ciudad: string; alCiudad: (c: string) => void };

type Respuesta = { lat: number; lng: number; direccion: string; ciudad: string; error?: string };

async function consultar(params: string): Promise<Respuesta> {
  const r = await fetch(`/api/ubicacion?${params}`);
  const d = (await r.json().catch(() => ({}))) as Respuesta;
  if (!r.ok) throw new Error(d.error ?? "No se pudo leer la ubicación.");
  return d;
}

// ¿Dónde atiende la tienda? Solo virtual (por WhatsApp) o una o más tiendas físicas con su punto en el mapa
export default function EditorUbicacion({ valor, alCambiar, ciudad, alCiudad }: Props) {
  const lista = valor.sucursales.length ? valor.sucursales : [sucursalVacia()];
  const cambiarSucursal = (i: number, s: Sucursal) => alCambiar({ ...valor, sucursales: lista.map((x, k) => (k === i ? s : x)) });

  return (
    <fieldset className="space-y-3 md:col-span-2">
      <legend className="text-sm font-semibold text-ink">¿Dónde atiendes?</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {(
          [
            ["virtual", "🛒 Solo tienda virtual", "Vendo por WhatsApp y envío por agencia. No hay local para visitar."],
            ["fisica", "🏬 Tengo tienda física", "Los clientes también pueden ir a mi tienda, puesto o almacén (una o varias)."],
          ] as const
        ).map(([tipo, titulo, texto]) => (
          <label key={tipo} className={`flex cursor-pointer gap-3 rounded-xl border p-3 ${valor.tipo === tipo ? "border-mag bg-mag/5" : "border-linea bg-white"}`}>
            <input type="radio" name="tipo-local" className="mt-1 accent-mag" checked={valor.tipo === tipo} onChange={() => alCambiar({ tipo, sucursales: lista })} />
            <span>
              <span className="block font-semibold">{titulo}</span>
              <span className="block text-xs text-suave">{texto}</span>
            </span>
          </label>
        ))}
      </div>

      {valor.tipo === "virtual" ? (
        <p className="rounded-xl bg-crema p-3 text-sm">
          Tus clientes verán: <b>🛒 Tienda virtual · envíos a todo el Perú{ciudad.trim() ? ` desde ${ciudad.trim()}` : ""}</b>. No mostramos ninguna dirección.
        </p>
      ) : (
        <div className="space-y-3">
          {lista.map((s, i) => (
            <TarjetaSucursal
              key={i}
              numero={i + 1}
              total={lista.length}
              valor={s}
              alCambiar={(nueva) => cambiarSucursal(i, nueva)}
              alQuitar={() => alCambiar({ ...valor, sucursales: lista.filter((_, k) => k !== i) })}
              alCiudad={(c) => !ciudad.trim() && c && alCiudad(c)}
            />
          ))}
          {lista.length < MAX_SUCURSALES && (
            <button type="button" className="btn-secundario h-11 w-full text-sm" onClick={() => alCambiar({ ...valor, sucursales: [...lista, sucursalVacia()] })}>
              + Agregar otra sucursal
            </button>
          )}
        </div>
      )}
    </fieldset>
  );
}

function TarjetaSucursal({ numero, total, valor, alCambiar, alQuitar, alCiudad }: {
  numero: number; total: number; valor: Sucursal; alCambiar: (s: Sucursal) => void; alQuitar: () => void; alCiudad: (c: string) => void;
}) {
  const [link, setLink] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [buscando, setBuscando] = useState(false);

  function aplicar(d: Respuesta) {
    alCambiar({ ...valor, punto: { lat: d.lat, lng: d.lng }, direccion: d.direccion || valor.direccion });
    alCiudad(d.ciudad);
    setMensaje(d.direccion ? "Listo: completamos la dirección. Agrega el número o puesto si falta y revisa el mapa." : "Listo. No encontramos el nombre de la calle: escríbelo tú.");
  }

  function usarMiUbicacion() {
    setMensaje("");
    if (!navigator.geolocation) return setMensaje("Tu navegador no puede dar tu ubicación. Pega el link de Google Maps.");
    setBuscando(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          aplicar(await consultar(`lat=${pos.coords.latitude}&lng=${pos.coords.longitude}`));
        } catch (e) {
          setMensaje((e as Error).message);
        }
        setBuscando(false);
      },
      () => {
        setBuscando(false);
        setMensaje("No pudimos leer tu ubicación. Dale permiso al navegador o pega el link de Google Maps.");
      },
      { enableHighAccuracy: true, timeout: 15000 },
    );
  }

  async function usarLink() {
    setMensaje("");
    setBuscando(true);
    try {
      aplicar(await consultar(`link=${encodeURIComponent(link.trim())}`));
      setLink("");
    } catch {
      setMensaje("No reconocimos ese link. En Google Maps toca tu tienda → Compartir → Copiar vínculo y pégalo aquí.");
    }
    setBuscando(false);
  }

  return (
    <div className="space-y-3 rounded-xl border border-linea bg-white p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="font-semibold">{total > 1 ? `Sucursal ${numero}` : "Tu tienda"}</p>
        {total > 1 && (
          <button type="button" className="h-8 rounded-lg px-2 text-sm font-semibold text-suave hover:bg-crema" onClick={alQuitar}>
            Quitar
          </button>
        )}
      </div>

      <div className="space-y-2">
        <p className="text-sm font-semibold">1. Marca dónde está</p>
        <div className="flex gap-2">
          <input
            className="h-10 min-w-0 flex-1 rounded-xl border border-linea px-3 text-sm"
            value={link}
            onChange={(e) => setLink(e.target.value)}
            placeholder="Pega el link de Google Maps (ej.: https://maps.app.goo.gl/…)"
            aria-label={`Link de Google Maps de la sucursal ${numero}`}
          />
          <button type="button" className="btn-secundario h-10 px-3 text-sm" onClick={usarLink} disabled={!link.trim() || buscando}>
            Usar link
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-secundario h-10 px-3 text-sm" onClick={usarMiUbicacion} disabled={buscando}>
            {buscando ? "Buscando…" : "📍 Estoy aquí: usar mi ubicación"}
          </button>
          {valor.punto && (
            <button type="button" className="h-10 rounded-xl px-3 text-sm font-semibold text-suave hover:bg-crema" onClick={() => alCambiar({ ...valor, punto: null })}>
              Quitar punto
            </button>
          )}
        </div>
        {mensaje && <p className="text-xs text-suave" role="status">{mensaje}</p>}
        {valor.punto && (
          <iframe title={`Mapa de la sucursal ${numero}`} src={mapaEmbebido(valor.punto.lat, valor.punto.lng)} className="h-48 w-full rounded-xl border border-linea" loading="lazy" />
        )}
      </div>

      <div className="space-y-2">
        <p className="text-sm font-semibold">2. Revisa los datos</p>
        <div className="grid gap-3 md:grid-cols-2">
          {total > 1 && (
            <label className="campo md:col-span-2">
              Nombre de la sucursal <span className="font-normal">(opcional)</span>
              <input maxLength={60} value={valor.nombre} onChange={(e) => alCambiar({ ...valor, nombre: e.target.value })} placeholder="Ej.: Tienda principal, Sucursal Gamarra" />
            </label>
          )}
          <label className="campo">
            Dirección
            <input required maxLength={120} value={valor.direccion} onChange={(e) => alCambiar({ ...valor, direccion: e.target.value })} placeholder="Ej.: Jr. Gamarra 650, Galería Central, puesto 214" />
          </label>
          <label className="campo">
            Referencia <span className="font-normal">(opcional)</span>
            <input maxLength={120} value={valor.referencia} onChange={(e) => alCambiar({ ...valor, referencia: e.target.value })} placeholder="Ej.: frente al parque, segundo piso" />
          </label>
        </div>
      </div>
    </div>
  );
}
