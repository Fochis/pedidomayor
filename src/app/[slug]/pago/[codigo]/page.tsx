import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { limiteMemoria } from "@/lib/api";
import type { Metadata } from "next";
import Link from "next/link";
import { obtenerTienda } from "@/lib/obtenerTienda";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { TEMA_BASE, variablesTema } from "@/lib/tema";
import SubirComprobante from "./SubirComprobante";
import EstadoDelPedido from "./EstadoDelPedido";
import type { Seguimiento } from "@/lib/seguimiento";

type Props = { params: Promise<{ slug: string; codigo: string }> };

export const metadata: Metadata = { title: "Tu pedido · PedidoMayor", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// Página del pedido para el cliente: en qué va (fase 34) y subir la captura de su pago (Yape, Plin, transferencia)
export default async function PaginaPago({ params }: Props) {
  const { slug, codigo } = await params;
  const tienda = await obtenerTienda(slug);
  if (!tienda) notFound();

  let pedido: Seguimiento | null = null;
  // Límite por conexión: quien prueba códigos al azar se queda sin respuesta un rato
  // (la base además pausa la tienda una hora tras 100 códigos equivocados)
  const h = await headers();
  const ip = h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "sin-ip";
  if (!tienda.demo && /^[A-Za-z0-9]{6,10}$/.test(codigo) && limiteMemoria(`pago:${ip}`, 30, 10 * 60_000)) {
    const supabase = await crearClienteServidor();
    const { data } = await supabase.rpc("seguimiento_pedido", { p_slug: slug, p_codigo: codigo });
    pedido = (data as Seguimiento | null) ?? null;
  }

  return (
    <div className="min-h-dvh bg-crema" style={variablesTema(tienda.tema ?? TEMA_BASE)}>
      <header className="mx-auto max-w-lg px-4 pt-4">
        <Link href={`/${tienda.slug}`} className="inline-flex h-10 items-center rounded-full bg-white px-4 text-sm font-semibold text-ink hover:bg-niebla">
          ← Volver al catálogo
        </Link>
        <div className={`mt-3 rounded-[28px] p-6 text-white ${tienda.tema?.cabecera === "solido" ? "bg-mag" : "bg-gradient-to-br from-mag to-mag-oscuro"}`}>
          <p className="text-sm font-medium text-white/75">{tienda.nombre}</p>
          <h1 className="font-display text-4xl font-extrabold">Tu pedido</h1>
        </div>
      </header>
      <main className="mx-auto max-w-lg px-4 pb-12 pt-3">
        {pedido ? (
          <div className="space-y-4">
            <EstadoDelPedido pedido={pedido} whatsapp={tienda.demo ? "" : tienda.whatsapp} />
            {pedido.estado === "nuevo" && <SubirComprobante pedido={pedido} slug={tienda.slug} whatsapp={tienda.demo ? "" : tienda.whatsapp} />}
          </div>
        ) : (
          <div className="tarjeta space-y-2 p-7 text-center">
            <span className="mx-auto mb-2 grid h-12 w-12 place-items-center rounded-full bg-niebla text-suave" aria-hidden="true">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
            </span>
            <p className="font-semibold">No encontramos el pedido N.° {codigo.toUpperCase().slice(0, 10)}</p>
            <p className="text-sm text-suave">
              Revisa el código que aparece en tu mensaje de WhatsApp. Si acabas de enviar tu pedido, espera unos segundos y vuelve a abrir esta página.
            </p>
          </div>
        )}
      </main>
    </div>
  );
}
