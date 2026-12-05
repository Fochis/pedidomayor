"use client";

import { useState } from "react";
import { soles } from "@/lib/pedido";

// Página de inicio: el visitante mueve la cantidad y ve cómo el precio pasa a "por mayor" solo,
// igual que en un catálogo real, y cómo llegaría el pedido al WhatsApp de la tienda.
const ESCALAS = [
  { desde: 1, precio: 15 },
  { desde: 12, precio: 12 },
  { desde: 50, precio: 11 },
];
const MAX = 72;

export default function Cotizador() {
  const [cant, setCant] = useState(10);
  const escala = [...ESCALAS].reverse().find((e) => cant >= e.desde)!;
  const siguiente = ESCALAS.find((e) => e.desde > cant);
  const total = cant * escala.precio;
  const ahorro = cant * ESCALAS[0].precio - total;
  const fijar = (n: number) => setCant(Math.min(MAX, Math.max(1, Math.round(n) || 1)));
  const porMayor = escala.desde > 1;

  return (
    <div className="grid gap-4" data-ui>
      {/* Producto como se ve en el catálogo */}
      <div className="rounded-[28px] bg-white p-5 text-ink sm:p-6">
        <div className="flex items-start gap-4">
          <div className="grid h-20 w-20 shrink-0 place-items-center rounded-2xl bg-[#2a9d8f1f] sm:h-24 sm:w-24">
            <svg viewBox="0 0 40 40" width="62%" height="62%" aria-hidden="true">
              <path d="M13 6L5 10 2 18l7 2 1-4v18h20V16l1 4 7-2-3-8-8-4q-7 5-14 0z" fill="#2a9d8f" />
            </svg>
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm text-suave">Textiles Andinos · catálogo mayorista</p>
            <p className="text-lg font-semibold leading-tight sm:text-xl">Polera algodón pima</p>
            <p className="mt-1 text-sm text-suave">
              S/ 15 c/u · <span className="text-verde">S/ 12 desde 12</span> · <span className="text-verde">S/ 11 desde 50</span>
            </p>
          </div>
        </div>

        <div className="mt-6 flex items-end justify-between gap-4">
          <div>
            <p className="text-sm text-suave">Precio por unidad</p>
            <p className={`whitespace-nowrap font-display text-[2.6rem] font-extrabold leading-none tabular-nums sm:text-5xl lg:text-6xl transition-colors duration-300 ${porMayor ? "text-verde" : "text-ink"}`}>
              {soles(escala.precio)}
            </p>
          </div>
          <p className={`mb-1 whitespace-nowrap rounded-full px-3 py-1 text-sm font-semibold transition-colors duration-300 ${porMayor ? "bg-verde-claro text-verde" : "bg-niebla text-suave"}`}>
            {porMayor ? "Precio por mayor" : "Precio por menor"}
          </p>
        </div>

        <label className="mt-5 block">
          <span className="sr-only">Cantidad de poleras</span>
          <input
            type="range"
            min={1}
            max={MAX}
            value={cant}
            onChange={(e) => fijar(Number(e.target.value))}
            className="h-2 w-full cursor-pointer appearance-none rounded-full bg-niebla accent-mag"
          />
        </label>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => fijar(cant - 1)} className="btn-cant" aria-label="Una polera menos">−</button>
          <input
            inputMode="numeric"
            value={cant}
            onChange={(e) => fijar(Number(e.target.value.replace(/\D/g, "")))}
            aria-label="Cantidad de poleras"
            className="h-10 w-16 rounded-full bg-niebla text-center text-base font-bold tabular-nums"
          />
          <button type="button" onClick={() => fijar(cant + 1)} className="btn-cant" aria-label="Una polera más">+</button>
          <button type="button" onClick={() => fijar(cant + 12)} className="btn-cant px-4 text-sm">+1 docena</button>
          <p className="ml-auto text-sm text-suave">
            {siguiente ? <>Faltan <b className="text-ink">{siguiente.desde - cant}</b> para {soles(siguiente.precio)}</> : "Mejor precio alcanzado"}
          </p>
        </div>
      </div>

      {/* Así llega el pedido */}
      <div className="ml-auto w-[92%] rounded-[24px] rounded-br-md bg-[#d9fdd3] p-4 text-[15px] leading-snug text-ink sm:w-[80%]" aria-live="polite">
        <p className="font-semibold">Nuevo pedido · Textiles Andinos</p>
        <p className="mt-1.5">
          {cant} × Polera algodón pima a {soles(escala.precio)}
          <br />
          Total: <b>{soles(total)}</b>
          {ahorro > 0 && <> · ahorras {soles(ahorro)}</>}
          <br />
          Envío: Arequipa por Shalom · Pago: Yape
        </p>
        <p className="mt-1 text-right text-xs text-suave">10:24 ✓✓</p>
      </div>
    </div>
  );
}
