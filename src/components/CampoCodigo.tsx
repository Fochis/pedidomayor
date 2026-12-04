"use client";

import { limpiarCodigo } from "@/lib/dosPasos";

// Campo para el código de 6 dígitos de la app de verificación
export default function CampoCodigo({ valor, alCambiar, etiqueta = "Código de tu app (6 números)", autoFocus }: {
  valor: string;
  alCambiar: (v: string) => void;
  etiqueta?: string;
  autoFocus?: boolean;
}) {
  return (
    <label className="campo">
      {etiqueta}
      <input
        value={valor}
        onChange={(e) => alCambiar(limpiarCodigo(e.target.value))}
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="\d{6}"
        maxLength={7}
        placeholder="123456"
        autoFocus={autoFocus}
        className="text-center font-mono text-2xl tracking-[0.4em]"
      />
    </label>
  );
}
