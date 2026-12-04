"use client";

import { useState } from "react";
import { enPeru, leerUbicacion, mapaEmbebido } from "@/lib/horario";

export type Ubicacion = {
  tipo: "virtual" | "fisica";
  direccion: string;
  referencia: string;
  punto: { lat: number; lng: number } | null;
};

type Props = { valor: Ubicacion; alCambiar: (u: Ubicacion) => void; ciudad: string };

// ¿Dónde atiende la tienda? Solo virtual (por WhatsApp) o con local físico y punto exacto en el mapa
export default function EditorUbicacion({ valor, alCambiar, ciudad }: Props) {
  const [link, setLink] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [buscando, setBuscando] = useState(false);
  const cambiar = (parte: Partial<Ubicacion>) => alCambiar({ ...valor, ...parte });

  function usarMiUbicacion() {
    setMensaje("");
    if (!navigator.geolocation) return setMensaje("Tu navegador no puede dar tu ubicación. Pega el link de Google Maps.");
    setBuscando(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setBuscando(false);
        const { latitude: lat, longitude: lng } = pos.coords;
        if (!enPeru(lat, lng)) return setMensaje("Esa ubicación no está en el Perú.");
        cambiar({ punto: { lat: Math.round(lat * 1e6) / 1e6, lng: Math.round(lng * 1e6) / 1e6 } });
        setMensaje("Listo. Revisa en el mapa que el punto esté en tu tienda.");
      },
      () => {
        setBuscando(false);
        setMensaje("No pudimos leer tu ubicación. Dale permiso al navegador o pega el link de Google Maps.");
      },
      { enableHighAccuracy: true, timeout: 15000 },
    );
  }

  function usarLink() {
    const punto = leerUbicacion(link);
    if (!punto) return setMensaje("No reconocimos ese link. En Google Maps toca tu tienda → Compartir → Copiar vínculo, o pega las coordenadas (ej.: -15.4997, -70.1333).");
    cambiar({ punto });
    setLink("");
    setMensaje("Listo. Revisa en el mapa que el punto esté en tu tienda.");
  }

  return (
    <fieldset className="space-y-3 md:col-span-2">
      <legend className="text-sm font-semibold text-ink">¿Dónde atiendes?</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {(
          [
            ["virtual", "🛒 Solo tienda virtual", "Vendo por WhatsApp y envío por agencia. No hay local para visitar."],
            ["fisica", "🏬 Tengo tienda física", "Los clientes también pueden ir a mi tienda, puesto o almacén."],
          ] as const
        ).map(([tipo, titulo, texto]) => (
          <label
            key={tipo}
            className={`flex cursor-pointer gap-3 rounded-xl border p-3 ${valor.tipo === tipo ? "border-mag bg-mag/5" : "border-linea bg-white"}`}
          >
            <input type="radio" name="tipo-local" className="mt-1 accent-mag" checked={valor.tipo === tipo} onChange={() => cambiar({ tipo })} />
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
        <div className="space-y-3 rounded-xl border border-linea bg-white p-3">
          <div className="grid gap-3 md:grid-cols-2">
            <label className="campo">
              Dirección
              <input required maxLength={120} value={valor.direccion} onChange={(e) => cambiar({ direccion: e.target.value })} placeholder="Ej.: Jr. Gamarra 650, Galería Central, puesto 214" />
            </label>
            <label className="campo">
              Referencia <span className="font-normal">(opcional)</span>
              <input maxLength={120} value={valor.referencia} onChange={(e) => cambiar({ referencia: e.target.value })} placeholder="Ej.: frente al parque, segundo piso" />
            </label>
          </div>

          <div className="space-y-2">
            <p className="text-sm font-semibold">Ubicación exacta en el mapa</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn-secundario h-10 px-3 text-sm" onClick={usarMiUbicacion} disabled={buscando}>
                {buscando ? "Buscando…" : "📍 Estoy en mi tienda: usar mi ubicación"}
              </button>
              {valor.punto && (
                <button type="button" className="h-10 rounded-xl px-3 text-sm font-semibold text-suave hover:bg-crema" onClick={() => cambiar({ punto: null })}>
                  Quitar punto
                </button>
              )}
            </div>
            <div className="flex gap-2">
              <input
                className="h-10 min-w-0 flex-1 rounded-xl border border-linea px-3 text-sm"
                value={link}
                onChange={(e) => setLink(e.target.value)}
                placeholder="O pega el link de Google Maps de tu tienda"
                aria-label="Link de Google Maps"
              />
              <button type="button" className="btn-secundario h-10 px-3 text-sm" onClick={usarLink} disabled={!link.trim()}>
                Usar link
              </button>
            </div>
            {mensaje && <p className="text-xs text-suave" role="status">{mensaje}</p>}
            {valor.punto ? (
              <iframe
                title="Ubicación de tu tienda"
                src={mapaEmbebido(valor.punto.lat, valor.punto.lng)}
                className="h-56 w-full rounded-xl border border-linea"
                loading="lazy"
              />
            ) : (
              <p className="rounded-xl bg-crema p-3 text-xs text-suave">Sin punto en el mapa: tus clientes verán solo la dirección.</p>
            )}
          </div>
        </div>
      )}
    </fieldset>
  );
}
