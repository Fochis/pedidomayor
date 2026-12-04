"use client";

import { useEffect, useState } from "react";

export default function TarjetaLink({ slug }: { slug: string }) {
  const [origen, setOrigen] = useState("");
  const [copiado, setCopiado] = useState(false);
  useEffect(() => setOrigen(location.origin), []);
  const link = `${origen}/${slug}`;
  const texto = `¡Hola! 👋 Este es nuestro catálogo mayorista. Elige tus productos, mira el precio por mayor al instante y envíanos tu pedido por WhatsApp: ${link}`;

  async function copiar() {
    try {
      await navigator.clipboard.writeText(link);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {}
  }

  return (
    <section className="rounded-2xl bg-ink p-5 text-white shadow-sm">
      <h2 className="font-display text-lg font-extrabold">Tu link para clientes</h2>
      <p className="mt-1 text-sm text-white/70">Compártelo en tus estados, grupos y Facebook.</p>
      <p className="mt-3 break-all rounded-xl bg-white/10 px-3 py-2 font-mono text-sm">{link || `/${slug}`}</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button className="h-11 rounded-xl bg-white font-semibold text-ink" onClick={copiar}>{copiado ? "¡Copiado!" : "Copiar link"}</button>
        <a className="grid h-11 place-items-center rounded-xl bg-wa font-semibold" href={`https://wa.me/?text=${encodeURIComponent(texto)}`} target="_blank" rel="noreferrer">
          Compartir
        </a>
      </div>
    </section>
  );
}
