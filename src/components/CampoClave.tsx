"use client";

import { useState } from "react";
import { evaluarClave } from "@/lib/seguridad";

type Props = {
  etiqueta: string;
  valor: string;
  alCambiar: (v: string) => void;
  nueva?: boolean; // muestra medidor de seguridad
  correo?: string;
  autoComplete: string;
  name?: string;
};

// Campo de contraseña con botón ver/ocultar, aviso de Bloq Mayús y medidor de seguridad.
export default function CampoClave({ etiqueta, valor, alCambiar, nueva = false, correo = "", autoComplete, name }: Props) {
  const [ver, setVer] = useState(false);
  const [mayus, setMayus] = useState(false);
  const ev = evaluarClave(valor, correo);
  const colores = ["bg-mag", "bg-mag", "bg-corn", "bg-verde", "bg-verde"];
  const detectar = (e: React.KeyboardEvent<HTMLInputElement>) => setMayus(e.getModifierState?.("CapsLock") ?? false);

  return (
    <div className="space-y-1.5">
      <label className="campo">
        {etiqueta}
        <div className="relative">
          <input
            type={ver ? "text" : "password"}
            name={name}
            required
            maxLength={72}
            value={valor}
            onChange={(e) => alCambiar(e.target.value)}
            onKeyUp={detectar}
            onKeyDown={detectar}
            onBlur={() => setMayus(false)}
            autoComplete={autoComplete}
            className="!pr-20"
          />
          <button
            type="button"
            onClick={() => setVer(!ver)}
            className="absolute inset-y-1 right-1 rounded-lg px-3 text-sm font-semibold text-mag hover:bg-crema"
            aria-label={ver ? "Ocultar contraseña" : "Mostrar contraseña"}
          >
            {ver ? "Ocultar" : "Ver"}
          </button>
        </div>
      </label>
      {mayus && <p className="text-xs font-semibold text-cafe">⚠️ Tienes activadas las MAYÚSCULAS (Bloq Mayús).</p>}
      {nueva && valor && (
        <div aria-live="polite">
          <div className="flex gap-1" aria-hidden="true">
            {[0, 1, 2, 3].map((i) => (
              <span key={i} className={`h-1.5 flex-1 rounded-full ${i < Math.max(ev.puntos, 1) ? colores[ev.puntos] : "bg-linea"}`} />
            ))}
          </div>
          <p className="mt-1 text-xs text-suave">
            Seguridad: <b className="text-ink">{ev.texto}</b>
            {ev.errores.length > 0 && <> · {ev.errores[0]}</>}
          </p>
        </div>
      )}
    </div>
  );
}
