import type { Metadata } from "next";
import Reintentar from "./Reintentar";

export const metadata: Metadata = { title: "Sin conexión · PedidoMayor", robots: { index: false } };

// Se muestra cuando la app instalada se abre sin internet (la guarda el service worker).
export default function SinConexion() {
  return (
    <main className="grid min-h-dvh place-items-center bg-crema p-6 text-center">
      <div className="max-w-sm space-y-3">
        <p className="text-5xl" aria-hidden="true">📶</p>
        <h1 className="font-display text-2xl font-extrabold">Sin conexión a internet</h1>
        <p className="text-suave">Revisa tus datos o tu wifi. Cuando vuelva la señal, toca el botón para seguir.</p>
        <Reintentar />
      </div>
    </main>
  );
}
