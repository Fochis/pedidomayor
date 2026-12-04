"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { crearClienteNavegador } from "@/lib/supabase/cliente";
import { aSlug, SLUGS_RESERVADOS } from "@/lib/db";

export default function CrearTienda({ correo }: { correo: string }) {
  const router = useRouter();
  const [nombre, setNombre] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTocado, setSlugTocado] = useState(false);
  const [celular, setCelular] = useState("");
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(false);
  const [invitacion, setInvitacion] = useState<string | null>(null);

  // ¿Llegó aquí desde un enlace de invitación de ayudante? (se guarda en /unirse)
  useEffect(() => {
    try {
      const g = JSON.parse(localStorage.getItem("pedidomayor:invitacion") ?? "null") as { codigo: string; fecha: number } | null;
      if (g && Date.now() - g.fecha < 7 * 86_400_000 && /^[0-9a-f]{64}$/.test(g.codigo)) setInvitacion(g.codigo);
    } catch {}
  }, []);

  const slugFinal = slugTocado ? slug : aSlug(nombre);

  async function crear(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const numero = celular.replace(/\D/g, "");
    if (!/^9\d{8}$/.test(numero)) return setError("El WhatsApp debe tener 9 dígitos y empezar con 9.");
    if (slugFinal.length < 3) return setError("El link debe tener al menos 3 letras o números.");
    if (SLUGS_RESERVADOS.includes(slugFinal)) return setError("Ese link está reservado. Prueba con otro.");
    setCargando(true);
    const supabase = crearClienteNavegador();
    const { error } = await supabase.from("tiendas").insert({ nombre: nombre.trim(), slug: slugFinal, whatsapp: `51${numero}` });
    setCargando(false);
    if (error) {
      if (error.code === "23505" && /slug/.test(error.message)) return setError("Ese link ya lo usa otra tienda. Prueba con otro.");
      if (error.code === "23505") return setError("Tu cuenta ya tiene una tienda. Recarga la página.");
      return setError("No se pudo crear la tienda. Revisa los datos e inténtalo otra vez.");
    }
    router.refresh();
  }

  return (
    <section className="mx-auto max-w-lg space-y-4 px-5 py-8 sm:py-12">
      <div>
        <h1 className="font-display text-2xl font-extrabold">¡Bienvenida/o! Creemos tu tienda</h1>
        <p className="mt-1 text-suave">Entraste como {correo}. Solo necesitamos 3 datos.</p>
      </div>
      {invitacion && (
        <a href={`/unirse/${invitacion}`} className="tarjeta block border-mag/40 bg-[#fdf2f5]">
          <p className="font-semibold text-mag">🤝 Tienes una invitación para ayudar en una tienda</p>
          <p className="text-sm">¿Vienes a ayudar en el negocio de otra persona? Toca aquí para aceptarla en vez de crear tu tienda.</p>
        </a>
      )}
      <form onSubmit={crear} className="tarjeta space-y-4">
        <label className="campo">
          Nombre de tu negocio
          <input required minLength={2} maxLength={60} value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Ej.: Textiles Rosita" />
        </label>
        <label className="campo">
          Link de tu catálogo
          <div className="flex items-center overflow-hidden rounded-xl border border-linea bg-white">
            <span className="pl-3 text-sm font-normal text-suave">pedidomayor/</span>
            <input
              className="!border-0 !px-1"
              value={slugFinal}
              onChange={(e) => { setSlugTocado(true); setSlug(aSlug(e.target.value)); }}
              placeholder="textiles-rosita"
              aria-describedby="ayuda-slug"
            />
          </div>
          <span id="ayuda-slug" className="font-normal">Solo minúsculas, números y guiones. Es lo que compartirás con tus clientes.</span>
        </label>
        <label className="campo">
          WhatsApp donde recibirás los pedidos
          <div className="flex items-center overflow-hidden rounded-xl border border-linea bg-white">
            <span className="pl-3 text-sm font-normal text-suave">+51</span>
            <input
              className="!border-0 !px-2"
              required
              inputMode="numeric"
              value={celular}
              onChange={(e) => setCelular(e.target.value.replace(/[^\d ]/g, ""))}
              placeholder="9XX XXX XXX"
              autoComplete="tel-national"
            />
          </div>
        </label>
        {error && <p className="aviso-error" role="alert">{error}</p>}
        <button className="btn-principal w-full" disabled={cargando}>{cargando ? "Creando…" : "Crear mi tienda"}</button>
      </form>
    </section>
  );
}
