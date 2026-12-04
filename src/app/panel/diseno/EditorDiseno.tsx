"use client";

import { refrescarCatalogo } from "@/lib/refrescarCatalogo";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { crearClienteNavegador } from "@/lib/supabase/cliente";
import { aProducto, type FilaProducto, type FilaTienda } from "@/lib/db";
import { soles } from "@/lib/pedido";
import { contraste, mismoTema, revisarTema, RUBROS, TEMA_BASE, variablesTema, type Tema } from "@/lib/tema";
import ProductoImagen from "@/components/ProductoImagen";
import Aviso, { useAviso } from "../Aviso";

type Props = { tienda: FilaTienda; temaInicial: Tema; productos: FilaProducto[] };

const CAMPOS: { campo: "principal" | "acento" | "fondo"; titulo: string; ayuda: string }[] = [
  { campo: "principal", titulo: "Color principal", ayuda: "Cabecera, botones y precios destacados" },
  { campo: "acento", titulo: "Color de acento", ayuda: "Etiquetas de oferta y detalles" },
  { campo: "fondo", titulo: "Color de fondo", ayuda: "Fondo de toda la página" },
];

export default function EditorDiseno({ tienda, temaInicial, productos }: Props) {
  const router = useRouter();
  const { aviso, mostrar } = useAviso();
  const [tema, setTema] = useState<Tema>(temaInicial);
  const [guardado, setGuardado] = useState<Tema>(temaInicial);
  const [textos, setTextos] = useState({ principal: temaInicial.principal, acento: temaInicial.acento, fondo: temaInicial.fondo });
  const [guardando, setGuardando] = useState(false);

  const avisos = revisarTema(tema);
  const cambios = !mismoTema(tema, guardado);

  function aplicar(t: Tema) {
    setTema(t);
    setTextos({ principal: t.principal, acento: t.acento, fondo: t.fondo });
  }

  function cambiarColor(campo: "principal" | "acento" | "fondo", valor: string) {
    setTextos((x) => ({ ...x, [campo]: valor }));
    const limpio = valor.trim().toLowerCase();
    const hex = /^#?[0-9a-f]{6}$/.test(limpio) ? (limpio.startsWith("#") ? limpio : `#${limpio}`) : null;
    if (hex) setTema((t) => ({ ...t, [campo]: hex }));
  }

  async function guardar() {
    if (avisos.length) return mostrar("Corrige los colores marcados antes de guardar");
    setGuardando(true);
    const base = mismoTema(tema, TEMA_BASE);
    const { error } = await crearClienteNavegador()
      .from("tiendas")
      .update({
        color_principal: base ? null : tema.principal,
        color_acento: base ? null : tema.acento,
        color_fondo: base ? null : tema.fondo,
        estilo_cabecera: tema.cabecera,
      })
      .eq("id", tienda.id);
    setGuardando(false);
    if (error) return mostrar("No se pudo guardar el diseño");
    setGuardado(tema);
    mostrar("¡Tu catálogo tiene nuevos colores! ✅");
    router.refresh();
    refrescarCatalogo();
  }

  const muestra = productos.map(aProducto);
  const inicial = (tienda.nombre.trim()[0] ?? "T").toUpperCase();

  return (
    <div className="contenedor space-y-6 py-6 lg:py-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-suave">Personaliza tu catálogo</p>
          <h1 className="font-display text-2xl font-extrabold sm:text-3xl">Diseño y colores</h1>
          <p className="mt-1 max-w-2xl text-sm text-suave">Elige los colores que van con tu rubro. Tus clientes los verán en tu catálogo; el panel no cambia.</p>
        </div>
        <a href={`/${tienda.slug}`} target="_blank" rel="noreferrer" className="btn-secundario grid place-items-center text-sm">Ver mi catálogo ↗</a>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_420px] xl:items-start">
        <div className="space-y-6">
          {/* Plantillas por rubro */}
          <section className="tarjeta sm:p-6">
            <h2 className="font-display text-lg font-extrabold">1. Elige una plantilla según tu rubro</h2>
            <ul className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-4">
              {RUBROS.map((r) => {
                const activo = mismoTema(r.tema, tema);
                return (
                  <li key={r.nombre}>
                    <button
                      type="button"
                      onClick={() => aplicar(r.tema)}
                      aria-pressed={activo}
                      className={`w-full overflow-hidden rounded-2xl border-2 text-left transition hover:-translate-y-0.5 ${activo ? "border-ink shadow-md" : "border-linea"}`}
                    >
                      <div className="flex h-14 items-end gap-1.5 p-2" style={{ background: r.tema.cabecera === "degradado" ? `linear-gradient(135deg, ${r.tema.principal}, ${r.tema.principal}cc)` : r.tema.principal }}>
                        <span className="h-4 w-8 rounded-full" style={{ background: r.tema.acento }} />
                        <span className="h-4 w-4 rounded-full border border-white/40" style={{ background: r.tema.fondo }} />
                      </div>
                      <p className="flex items-center gap-1.5 bg-white px-2.5 py-2 text-sm font-semibold">
                        <span aria-hidden="true">{r.emoji}</span>
                        <span className="min-w-0 truncate">{r.nombre}</span>
                        {activo && <span className="ml-auto text-mag" aria-hidden="true">✓</span>}
                      </p>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>

          {/* Colores a mano */}
          <section className="tarjeta space-y-5 sm:p-6">
            <h2 className="font-display text-lg font-extrabold">2. Ajusta los colores a tu gusto</h2>
            <div className="grid gap-4 md:grid-cols-3">
              {CAMPOS.map(({ campo, titulo, ayuda }) => {
                const malo = avisos.some((a) => a.campo === campo);
                return (
                  <div key={campo} className={`rounded-2xl border p-3 ${malo ? "border-mag bg-mag/5" : "border-linea"}`}>
                    <p className="font-semibold">{titulo}</p>
                    <p className="text-xs text-suave">{ayuda}</p>
                    <div className="mt-3 flex items-center gap-2">
                      <input
                        type="color"
                        value={tema[campo]}
                        onChange={(e) => cambiarColor(campo, e.target.value)}
                        aria-label={`Elegir ${titulo.toLowerCase()}`}
                        className="h-11 w-14 cursor-pointer rounded-lg border border-linea bg-white p-1"
                      />
                      <input
                        value={textos[campo]}
                        onChange={(e) => cambiarColor(campo, e.target.value)}
                        maxLength={7}
                        spellCheck={false}
                        aria-label={`Código de ${titulo.toLowerCase()}`}
                        className="h-11 w-full min-w-0 rounded-xl border border-linea px-3 font-mono uppercase"
                      />
                    </div>
                    <p className="mt-2 text-xs text-suave">
                      Legibilidad:{" "}
                      <b className={malo ? "text-mag" : "text-verde"}>
                        {malo ? "baja" : "buena"} ({contraste(tema[campo], campo === "principal" ? "#ffffff" : "#1d1116").toFixed(1)}:1)
                      </b>
                    </p>
                  </div>
                );
              })}
            </div>

            <fieldset>
              <legend className="font-semibold">Estilo de la cabecera</legend>
              <div className="mt-2 grid grid-cols-2 gap-3 sm:max-w-md">
                {(["degradado", "solido"] as const).map((c) => (
                  <label key={c} className={`flex cursor-pointer items-center gap-3 rounded-xl border-2 p-3 ${tema.cabecera === c ? "border-ink" : "border-linea"}`}>
                    <input type="radio" name="cabecera" className="accent-ink" checked={tema.cabecera === c} onChange={() => setTema({ ...tema, cabecera: c })} />
                    <span className="h-8 w-12 rounded-lg" style={{ background: c === "degradado" ? `linear-gradient(135deg, ${tema.principal}, ${tema.principal}99)` : tema.principal }} />
                    <span className="font-semibold">{c === "degradado" ? "Degradado" : "Sólido"}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            {avisos.length > 0 && (
              <ul className="aviso-error space-y-1" role="alert">
                {avisos.map((a) => <li key={a.campo}>• {a.texto}</li>)}
              </ul>
            )}
          </section>

          <div className="sticky bottom-20 z-10 flex flex-wrap gap-2 lg:bottom-4">
            <button className="btn-principal shadow-lg md:px-10" disabled={guardando || !cambios || avisos.length > 0} onClick={guardar}>
              {guardando ? "Guardando…" : cambios ? "Guardar diseño" : "Diseño guardado ✓"}
            </button>
            {cambios && (
              <button className="btn-secundario shadow-lg" onClick={() => aplicar(guardado)} disabled={guardando}>Deshacer cambios</button>
            )}
          </div>
        </div>

        {/* Vista previa en vivo */}
        <aside className="xl:sticky xl:top-6">
          <p className="mb-2 text-sm font-bold uppercase tracking-wide text-suave">Vista previa en vivo</p>
          <div className="mx-auto max-w-[380px] overflow-hidden rounded-[2rem] border-8 border-ink bg-crema shadow-xl" style={variablesTema(tema)}>
            <div className={`p-4 text-white ${tema.cabecera === "degradado" ? "bg-gradient-to-br from-mag to-mag-oscuro" : "bg-mag"}`}>
              <div className="flex items-center gap-3">
                {tienda.logo_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={tienda.logo_url} alt="" className="h-11 w-11 rounded-xl bg-white object-cover" />
                ) : (
                  <span className="grid h-11 w-11 place-items-center rounded-xl bg-white font-display text-lg font-extrabold text-mag">{inicial}</span>
                )}
                <div className="min-w-0">
                  <p className="truncate font-display font-extrabold">{tienda.nombre}</p>
                  <p className="truncate text-xs text-white/80">{tienda.descripcion}</p>
                </div>
              </div>
              <div className="mt-3 flex gap-1.5">
                {tienda.pagos.slice(0, 3).map((p) => <span key={p} className="chip">{p}</span>)}
              </div>
            </div>
            <div className="space-y-3 p-3">
              <div className="flex gap-2 text-xs font-semibold">
                <span className="rounded-full bg-mag px-3 py-1.5 text-white">Todos</span>
                <span className="rounded-full bg-white px-3 py-1.5">Novedades</span>
              </div>
              {(muestra.length ? muestra : [null, null]).map((p, i) => (
                <div key={p?.id ?? i} className="flex gap-3 rounded-2xl bg-white p-3 shadow-sm">
                  <div className="relative">
                    {p ? <ProductoImagen forma={p.forma} color={p.color} foto={p.fotoUrl} size={72} /> : <div className="h-[72px] w-[72px] rounded-xl bg-crema" />}
                    <span className="absolute -left-1 -top-1 rounded-full bg-corn px-1.5 py-0.5 text-[10px] font-extrabold text-ink shadow">-30%</span>
                  </div>
                  <div className="min-w-0 flex-1 text-sm">
                    <p className="truncate font-semibold">{p?.nombre ?? "Tu producto"}</p>
                    <p className="text-xs text-suave">{p ? soles(p.precioMenor) : "S/ 20.00"} c/u</p>
                    <p className="font-bold text-mag-oscuro">{p ? soles(p.precioMayor) : "S/ 14.00"} <span className="text-xs font-normal text-suave">por mayor</span></p>
                    <div className="mt-1 flex justify-end">
                      <span className="rounded-lg bg-mag px-3 py-1 text-xs font-semibold text-white">Agregar</span>
                    </div>
                  </div>
                </div>
              ))}
              <div className="rounded-xl bg-corn-claro p-2 text-xs font-semibold text-cafe">🎉 ¡Estás ahorrando S/ 48.00 por comprar por mayor!</div>
              <div className="flex h-11 items-center justify-center rounded-xl bg-wa text-sm font-semibold text-white">Enviar pedido por WhatsApp</div>
            </div>
          </div>
        </aside>
      </div>
      <Aviso texto={aviso} />
    </div>
  );
}
