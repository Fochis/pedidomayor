"use client";

import { useEffect, useState } from "react";
import { crearClienteNavegador } from "@/lib/supabase/cliente";
import { comprimirFoto } from "@/lib/fotos";
import { soles } from "@/lib/pedido";

export type PedidoPago = {
  id: string;
  codigo: string;
  total: number | string;
  unidades: number;
  estado: string;
  pago: string;
  tiene_comprobante: boolean;
  puede_subir: boolean;
};

export default function SubirComprobante({ pedido, slug, whatsapp }: { pedido: PedidoPago; slug: string; whatsapp: string }) {
  const [foto, setFoto] = useState<File | null>(null);
  const [vista, setVista] = useState<string | null>(null);
  const [subiendo, setSubiendo] = useState(false);
  const [listo, setListo] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!foto) return setVista(null);
    const url = URL.createObjectURL(foto);
    setVista(url);
    return () => URL.revokeObjectURL(url);
  }, [foto]);

  function elegir(archivo: File | undefined) {
    setError("");
    if (!archivo) return;
    if (!archivo.type.startsWith("image/")) return setError("Elige una imagen (la captura de tu pago).");
    if (archivo.size > 15 * 1024 * 1024) return setError("La imagen es muy pesada. Toma una captura de pantalla y súbela.");
    setFoto(archivo);
  }

  async function subir() {
    if (!foto) return;
    setSubiendo(true);
    setError("");
    try {
      const imagen = await comprimirFoto(foto, 1600);
      const ruta = `${pedido.id}/${crypto.randomUUID()}.jpg`;
      const supabase = crearClienteNavegador();
      const subida = await supabase.storage.from("comprobantes").upload(ruta, imagen, { contentType: "image/jpeg" });
      if (subida.error) throw subida.error;
      const { error } = await supabase.rpc("registrar_comprobante", { p_slug: slug, p_codigo: pedido.codigo, p_ruta: ruta });
      if (error) throw error;
      setListo(true);
    } catch {
      setError("No se pudo subir. Revisa tu internet e inténtalo otra vez, o envía la captura por WhatsApp.");
    } finally {
      setSubiendo(false);
    }
  }

  const aviso = whatsapp
    ? `https://wa.me/${whatsapp}?text=${encodeURIComponent(`Hola, ya subí el comprobante de pago de mi pedido N.° ${pedido.codigo}.`)}`
    : "";

  return (
    <div className="space-y-4">
      <section className="tarjeta">
        <p className="text-sm text-suave">Pedido</p>
        <div className="flex items-baseline justify-between gap-3">
          <p className="font-mono text-lg font-bold">N.° {pedido.codigo}</p>
          <p className="font-display text-2xl font-extrabold">{soles(Number(pedido.total))}</p>
        </div>
        <p className="text-sm text-suave">{pedido.unidades} unidades · pago por {pedido.pago}</p>
      </section>

      {listo ? (
        <section className="tarjeta space-y-3 text-center">
          <p className="text-4xl" aria-hidden="true">✅</p>
          <p className="font-display text-lg font-extrabold">¡Comprobante enviado!</p>
          <p className="text-sm text-suave">La tienda revisará tu pago y te confirmará por WhatsApp cuando prepare tu envío.</p>
          {aviso && (
            <a href={aviso} target="_blank" rel="noopener noreferrer" className="btn-whatsapp">Avisar a la tienda por WhatsApp</a>
          )}
        </section>
      ) : !pedido.puede_subir ? (
        <section className="tarjeta space-y-2 text-center">
          <p className="text-4xl" aria-hidden="true">{pedido.tiene_comprobante ? "✅" : "ℹ️"}</p>
          <p className="font-semibold">
            {pedido.estado === "cancelado"
              ? "Este pedido fue cancelado. Si ya pagaste, escríbele a la tienda por WhatsApp para que lo reabra."
              : pedido.estado !== "nuevo"
              ? "Este pedido ya fue atendido por la tienda."
              : pedido.tiene_comprobante
                ? "Ya recibimos tu comprobante."
                : "Ya no se pueden subir comprobantes para este pedido."}
          </p>
          <p className="text-sm text-suave">Si tienes alguna duda, escríbele a la tienda por WhatsApp.</p>
        </section>
      ) : (
        <section className="tarjeta space-y-4">
          <div>
            <h2 className="font-display text-lg font-extrabold">Sube la captura de tu pago</h2>
            <p className="text-sm text-suave">
              Después de pagar por {pedido.pago}, toma una captura de pantalla de la operación y súbela aquí. Solo la tienda la puede ver.
            </p>
          </div>
          {pedido.tiene_comprobante && (
            <p className="rounded-xl bg-crema p-3 text-sm">Ya subiste un comprobante. Si te equivocaste de imagen, puedes subir otra.</p>
          )}

          {vista ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={vista} alt="Vista previa de tu comprobante" className="mx-auto max-h-96 rounded-xl border border-linea object-contain" />
          ) : (
            <label className="grid cursor-pointer place-items-center rounded-2xl border-2 border-dashed border-linea p-8 text-center hover:bg-crema">
              <span className="text-4xl" aria-hidden="true">📷</span>
              <span className="mt-2 font-semibold">Elegir captura</span>
              <span className="text-xs text-suave">JPG o PNG</span>
              <input type="file" accept="image/*" className="sr-only" onChange={(e) => elegir(e.target.files?.[0])} />
            </label>
          )}

          {error && <p className="aviso-error" role="alert">{error}</p>}

          {foto && (
            <div className="flex flex-wrap gap-2">
              <button className="btn-principal flex-1" disabled={subiendo} onClick={subir}>
                {subiendo ? "Subiendo…" : "Enviar comprobante"}
              </button>
              <button className="btn-secundario" disabled={subiendo} onClick={() => setFoto(null)}>Cambiar</button>
            </div>
          )}
          <p className="text-xs text-suave">
            Tu comprobante se usa solo para que la tienda confirme tu pago (<a href="/privacidad" target="_blank" rel="noreferrer" className="font-semibold underline">privacidad</a>).
          </p>
        </section>
      )}
    </div>
  );
}
