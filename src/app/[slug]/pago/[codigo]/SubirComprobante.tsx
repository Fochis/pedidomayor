"use client";

import { useEffect, useState } from "react";
import { crearClienteNavegador } from "@/lib/supabase/cliente";
import { comprimirFoto } from "@/lib/fotos";
import type { Seguimiento } from "@/lib/seguimiento";

export type PedidoPago = Pick<Seguimiento, "id" | "codigo" | "estado" | "pago" | "tiene_comprobante" | "puede_subir">;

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
      {listo ? (
        <section className="tarjeta space-y-3 p-7 text-center">
          <span className="mx-auto mb-1 grid h-12 w-12 place-items-center rounded-full bg-verde-claro text-verde" aria-hidden="true">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
          </span>
          <p className="font-display text-lg font-extrabold">¡Comprobante enviado!</p>
          <p className="text-sm text-suave">La tienda revisará tu pago y te confirmará por WhatsApp cuando prepare tu envío.</p>
          {aviso && (
            <a href={aviso} target="_blank" rel="noopener noreferrer" className="btn-whatsapp">Avisar a la tienda por WhatsApp</a>
          )}
        </section>
      ) : !pedido.puede_subir ? (
        <section className="tarjeta space-y-2 p-7 text-center">
          {pedido.tiene_comprobante ? (
            <span className="mx-auto mb-1 grid h-12 w-12 place-items-center rounded-full bg-verde-claro text-verde" aria-hidden="true">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
            </span>
          ) : (
            <span className="mx-auto mb-1 grid h-12 w-12 place-items-center rounded-full bg-niebla font-bold text-suave" aria-hidden="true">i</span>
          )}
          <p className="font-semibold">
            {pedido.tiene_comprobante
                ? "Ya recibimos tu comprobante."
                : "Ya no se pueden subir comprobantes para este pedido."}
          </p>
          <p className="text-sm text-suave">Si tienes alguna duda, escríbele a la tienda por WhatsApp.</p>
        </section>
      ) : (
        <section className="tarjeta space-y-4 p-6">
          <div>
            <h2 className="font-display text-xl font-extrabold">Sube la captura de tu pago</h2>
            <p className="text-sm text-suave">
              Después de pagar por {pedido.pago}, toma una captura de pantalla de la operación y súbela aquí. Solo la tienda la puede ver.
            </p>
          </div>
          {pedido.tiene_comprobante && (
            <p className="rounded-2xl bg-crema p-3.5 text-sm">Ya subiste un comprobante. Si te equivocaste de imagen, puedes subir otra.</p>
          )}

          {vista ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={vista} alt="Vista previa de tu comprobante" className="mx-auto max-h-96 rounded-2xl bg-niebla object-contain" />
          ) : (
            <label className="grid cursor-pointer place-items-center rounded-3xl border-2 border-dashed border-linea p-8 text-center transition-colors hover:border-ink has-[:focus-visible]:border-ink">
              <span className="grid h-12 w-12 place-items-center rounded-full bg-niebla text-ink" aria-hidden="true">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>
              </span>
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
