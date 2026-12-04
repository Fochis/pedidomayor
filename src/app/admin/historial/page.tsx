import type { Metadata } from "next";
import { exigirAdmin } from "@/lib/admin";
import CabeceraAdmin from "../Cabecera";

export const metadata: Metadata = { title: "Historial · Administración · PedidoMayor", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

type Accion = { id: number; creado: string; admin_correo: string | null; accion: string; tienda_id: string | null; tienda_nombre: string | null; detalle: string | null };

const ICONOS: Record<string, string> = {
  "pausó tienda": "⏸️",
  "reactivó tienda": "▶️",
  "cambió plan": "⭐",
  "anotó cobro": "💵",
  "borró cobro": "🗑️",
  "borró errores": "🧹",
};

const cuando = (iso: string) =>
  new Intl.DateTimeFormat("es-PE", { timeZone: "America/Lima", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(iso));

// Todo lo que hizo un administrador: pausas, cambios de plan, cobros y errores borrados.
// Se guarda solo y no se puede editar ni borrar (sirve si algún día hay un reclamo).
export default async function PaginaHistorial() {
  const { supabase } = await exigirAdmin("/admin/historial");
  const { data, error } = await supabase.rpc("admin_historial");
  const lista = (data as Accion[] | null) ?? [];

  return (
    <main className="min-h-dvh bg-crema pb-16">
      <CabeceraAdmin activo="historial" />
      <div className="contenedor space-y-6 py-6 lg:py-10">
        <div>
          <h1 className="font-display text-2xl font-extrabold sm:text-3xl">Historial de acciones</h1>
          <p className="mt-1 max-w-2xl text-sm text-suave">
            Cada vez que un administrador pausa o reactiva una tienda, le cambia el plan, anota o borra un cobro, o borra errores,
            queda anotado aquí con la fecha y quién lo hizo. Nadie puede editarlo ni borrarlo.
          </p>
        </div>
        {error ? (
          <p className="tarjeta text-center text-suave">No se pudo cargar el historial. Recarga la página.</p>
        ) : lista.length === 0 ? (
          <p className="tarjeta py-8 text-center text-suave">Todavía no hay acciones anotadas.</p>
        ) : (
          <ol className="tarjeta divide-y divide-linea">
            {lista.map((a) => (
              <li key={a.id} className="flex gap-3 py-3">
                <span className="text-xl" aria-hidden="true">{ICONOS[a.accion] ?? "•"}</span>
                <div className="min-w-0">
                  <p className="font-semibold">
                    {a.accion.charAt(0).toUpperCase() + a.accion.slice(1)}
                    {a.tienda_nombre && <> · {a.tienda_nombre}</>}
                  </p>
                  {a.detalle && <p className="text-sm">{a.detalle}</p>}
                  <p className="text-xs text-suave">{cuando(a.creado)}{a.admin_correo ? ` · ${a.admin_correo}` : ""}</p>
                </div>
              </li>
            ))}
          </ol>
        )}
        {lista.length === 500 && <p className="text-center text-xs text-suave">Se muestran las 500 acciones más recientes.</p>}
      </div>
    </main>
  );
}
