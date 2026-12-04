"use client";

import InstalarApp from "./InstalarApp";
import InfoTienda, { ChipAbierto, sucursalesDe } from "./InfoTienda";
import { fotoPorCdn } from "@/lib/fotosCdn";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { TEMA_BASE, variablesTema } from "@/lib/tema";
import ProductoImagen from "./ProductoImagen";
import { CIUDADES, type Producto, type Tienda } from "@/lib/tiendas";
import { crearClienteNavegador } from "@/lib/supabase/cliente";
import {
  ajustarAlStock, avisoEscala, calcularLineas, claveCarrito, escalasDe, linkWhatsApp, precioUnitario, mensajeWhatsApp, nombreVariante, soles, totales, unidadesProducto, validarCliente,
  type Carrito, type DatosEnvio, type Linea,
} from "@/lib/pedido";

// Código corto para identificar el pedido en WhatsApp y en el panel del negocio
function nuevoCodigo() {
  const letras = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const azar = crypto.getRandomValues(new Uint8Array(6));
  return Array.from(azar, (n) => letras[n % letras.length]).join("");
}

function iniciales(nombre: string) {
  return nombre.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join("");
}

export default function Catalogo({ tienda }: { tienda: Tienda }) {
  const claveCarrito = `carrito:${tienda.slug}`;
  const locales = sucursalesDe(tienda).length;
  const tema = tienda.tema ?? TEMA_BASE;
  const [carrito, setCarrito] = useState<Carrito>({});
  const [busqueda, setBusqueda] = useState("");
  const [categoria, setCategoria] = useState("Todos");
  const [abierto, setAbierto] = useState(false);
  const [eligiendo, setEligiendo] = useState<string | null>(null); // producto con tallas/colores abierto
  const [codigo, setCodigo] = useState("");
  useEffect(() => setCodigo(nuevoCodigo()), []);
  // Último pedido enviado desde este equipo: para subir el comprobante de pago después
  const claveUltimo = `pedidomayor:ultimo:${tienda.slug}`;
  const [ultimo, setUltimo] = useState<string | null>(null);
  useEffect(() => {
    try {
      const u = JSON.parse(localStorage.getItem(claveUltimo) ?? "null");
      if (u?.codigo && Date.now() - u.fecha < 7 * 86_400_000) setUltimo(u.codigo);
    } catch {}
  }, [claveUltimo]);
  function olvidarUltimo() {
    setUltimo(null);
    try { localStorage.removeItem(claveUltimo); } catch {}
  }
  const [envio, setEnvio] = useState<DatosEnvio>({
    nombre: "", dni: "", celular: "", ciudad: CIUDADES[0], agencia: tienda.agencias[0], pago: tienda.pagos[0],
  });

  // Recordar nombre y celular del cliente en su propio equipo (el DNI no se guarda)
  useEffect(() => {
    try {
      const guardado = JSON.parse(localStorage.getItem("pedidomayor:cliente") ?? "{}");
      setEnvio((e) => ({ ...e, nombre: guardado.nombre ?? "", celular: guardado.celular ?? "" }));
    } catch {}
  }, []);
  useEffect(() => {
    try { localStorage.setItem("pedidomayor:cliente", JSON.stringify({ nombre: envio.nombre, celular: envio.celular })); } catch {}
  }, [envio.nombre, envio.celular]);

  // Recordar el carrito si el cliente recarga la página
  useEffect(() => {
    try {
      const guardado = localStorage.getItem(claveCarrito);
      if (guardado) setCarrito(ajustarAlStock(tienda, JSON.parse(guardado)));
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo al abrir el catálogo
  }, [claveCarrito]);
  useEffect(() => {
    try { localStorage.setItem(claveCarrito, JSON.stringify(carrito)); } catch {}
  }, [carrito, claveCarrito]);

  // Cerrar la hoja del pedido (o el selector de tallas) con Escape
  useEffect(() => {
    if (!abierto && !eligiendo) return;
    const cerrar = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setEligiendo(null);
      setAbierto(false);
    };
    window.addEventListener("keydown", cerrar);
    return () => window.removeEventListener("keydown", cerrar);
  }, [abierto, eligiendo]);

  const categorias = useMemo(
    () => ["Todos", ...Array.from(new Set(tienda.productos.map((p) => p.categoria)))],
    [tienda.productos],
  );
  const visibles = tienda.productos.filter(
    (p) =>
      (categoria === "Todos" || p.categoria === categoria) &&
      p.nombre.toLowerCase().includes(busqueda.trim().toLowerCase()),
  );
  const lineas = calcularLineas(tienda, carrito);
  const { unidades, total, ahorro } = totales(lineas);

  // No dejar pedir más de lo que hay en stock (si la tienda controla stock). La clave puede ser de una talla/color.
  const stockDe = (clave: string) => {
    const [id, varianteId] = clave.split("~");
    const p = tienda.productos.find((x) => x.id === id);
    return varianteId ? p?.variantes?.find((v) => v.id === varianteId)?.stock : p?.stock;
  };
  const tope = (clave: string, n: number) => {
    const stock = stockDe(clave);
    return stock == null ? n : Math.min(n, stock);
  };
  const cambiar = (clave: string, delta: number) =>
    setCarrito((c) => ({ ...c, [clave]: tope(clave, Math.max(0, (c[clave] ?? 0) + delta)) }));
  const fijar = (clave: string, valor: string) => {
    const n = Math.max(0, Math.floor(Number(valor) || 0));
    setCarrito((c) => ({ ...c, [clave]: tope(clave, n) }));
  };
  const productoEligiendo = tienda.productos.find((p) => p.id === eligiendo);

  // En la demo no hay número: WhatsApp deja elegir a quién mandarlo (para ver cómo queda el mensaje)
  const enlace = linkWhatsApp(tienda.demo ? "" : tienda.whatsapp, mensajeWhatsApp(tienda, lineas, envio, codigo || undefined));

  // Guarda el pedido para el panel del negocio (no bloquea el envío por WhatsApp)
  function registrar() {
    if (!codigo || tienda.demo) return;
    crearClienteNavegador()
      .rpc("registrar_pedido", {
        p_slug: tienda.slug,
        p_codigo: codigo,
        p_items: lineas.map((l) => ({ producto_id: l.producto.id, variante_id: l.variante?.id, cantidad: l.cantidad })),
        p_cliente: { nombre: envio.nombre, celular: envio.celular, ciudad: envio.ciudad, agencia: envio.agencia, pago: envio.pago },
      })
      .then(() => {}, () => {});
    setUltimo(codigo);
    try { localStorage.setItem(claveUltimo, JSON.stringify({ codigo, fecha: Date.now() })); } catch {}
    setTimeout(() => setCodigo(nuevoCodigo()), 1500);
  }
  const resumen = (
    <ResumenPedido
      tienda={tienda}
      lineas={lineas}
      total={total}
      ahorro={ahorro}
      envio={envio}
      setEnvio={setEnvio}
      enlace={enlace}
      alEnviar={registrar}
      vaciar={() => setCarrito({})}
    />
  );

  return (
    <div className="min-h-dvh bg-crema" style={variablesTema(tema)}>
      {tienda.demo && (
        <p className="bg-ink px-4 py-2 text-center text-sm text-white">
          🧪 <b>Tienda de demostración.</b> Prueba todo con confianza: el pedido no se envía a ninguna tienda real.
        </p>
      )}
      {/* Cabecera de la tienda */}
      <header className={`relative overflow-hidden text-white ${tema.cabecera === "degradado" ? "bg-gradient-to-br from-mag to-mag-oscuro" : "bg-mag"}`}>
        <div className="pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full bg-white/10" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-28 right-40 h-56 w-56 rounded-full bg-corn/20" aria-hidden="true" />
        <div className="contenedor relative py-6 sm:py-10">
          <div className="flex items-center gap-4">
            {tienda.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={fotoPorCdn(tienda.logoUrl)} alt="" className="h-14 w-14 shrink-0 rounded-2xl bg-white object-cover shadow-lg sm:h-16 sm:w-16" />
            ) : (
              <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-white font-display text-xl font-extrabold text-mag shadow-lg sm:h-16 sm:w-16 sm:text-2xl" aria-hidden="true">
                {iniciales(tienda.nombre)}
              </span>
            )}
            <div className="min-w-0">
              <h1 className="font-display text-2xl font-extrabold leading-tight sm:text-4xl">{tienda.nombre}</h1>
              <p className="text-sm text-white/85 sm:text-base">{tienda.descripcion}</p>
            </div>
          </div>
          <ul className="mt-4 flex flex-wrap gap-2" aria-label="Beneficios de la tienda">
            <li className="chip">🏷️ Precio por mayor automático</li>
            <li className="chip">🚚 Envíos a todo el Perú</li>
            <li className="chip">💳 {tienda.pagos.join(" · ")}</li>
            {tienda.ciudad && <li className="chip">📍 {tienda.ciudad}</li>}
            {locales > 0 ? (
              <li className="chip">
                <a href="#ubicacion" className="underline-offset-2 hover:underline">
                  {locales > 1 ? `🏬 ${locales} tiendas físicas · ver ubicaciones` : "🏬 Tienda física · ver ubicación"}
                </a>
              </li>
            ) : (
              <li className="chip">🛒 Tienda virtual</li>
            )}
            <ChipAbierto tienda={tienda} />
          </ul>
          <div className="relative mt-5 max-w-2xl">
            <svg className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-suave" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
              <circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" />
            </svg>
            <input
              type="search"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar producto"
              aria-label="Buscar producto"
              className="h-12 w-full rounded-xl bg-white pl-10 pr-3 text-base text-ink shadow-sm outline-none focus-visible:ring-4 focus-visible:ring-corn"
            />
          </div>
        </div>
      </header>

      {ultimo && !tienda.demo && (
        <div className="contenedor pt-4">
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-verde/30 bg-white p-3 shadow-sm sm:p-4">
            <span className="text-2xl" aria-hidden="true">🧾</span>
            <p className="min-w-0 flex-1 text-sm">
              <b>Pedido N.° {ultimo}.</b> Cuando pagues, sube la captura de tu pago para que la tienda lo confirme más rápido.
            </p>
            <Link href={`/${tienda.slug}/pago/${ultimo}`} className="btn-principal h-10 px-4 text-sm">Subir comprobante</Link>
            <button onClick={olvidarUltimo} className="h-10 rounded-xl px-2 text-suave hover:bg-crema" aria-label="Ocultar aviso">✕</button>
          </div>
        </div>
      )}

      <div className="contenedor lg:grid lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-8 2xl:gap-10">
        <div className="min-w-0">
          {/* Categorías */}
          <nav className="sticky top-0 z-10 -mx-4 flex gap-2 overflow-x-auto bg-crema/95 px-4 py-3 backdrop-blur [scrollbar-width:none] sm:-mx-6 sm:px-6 lg:mx-0 lg:flex-wrap lg:overflow-visible lg:px-0 [&::-webkit-scrollbar]:hidden" aria-label="Categorías">
            {categorias.map((c) => (
              <button
                key={c}
                onClick={() => setCategoria(c)}
                aria-pressed={c === categoria}
                className={`h-10 shrink-0 rounded-full border px-4 text-sm font-semibold transition-colors ${
                  c === categoria ? "border-ink bg-ink text-white" : "border-linea bg-white text-suave hover:border-ink/40"
                }`}
              >
                {c}
              </button>
            ))}
          </nav>

          <p className="pb-3 text-sm text-suave">
            {visibles.length} {visibles.length === 1 ? "producto" : "productos"}
            {categoria !== "Todos" && <> en <b className="text-ink">{categoria}</b></>}
          </p>

          {/* Productos */}
          <main className="grid gap-3 pb-32 sm:grid-cols-2 sm:gap-4 lg:pb-12 xl:grid-cols-3 2xl:grid-cols-4 min-[1900px]:grid-cols-5">
            {visibles.length === 0 && (
              <p className="col-span-full rounded-2xl bg-white py-12 text-center text-suave">
                No encontramos productos con ese nombre. Prueba con otra palabra.
              </p>
            )}
            {visibles.map((p) => {
              const conVariantes = !!p.variantes?.length;
              const cant = unidadesProducto(p, carrito);
              const aviso = avisoEscala(p, cant);
              const escalas = escalasDe(p);
              const mejor = escalas[escalas.length - 1].precio;
              const descuento = Math.round((1 - mejor / p.precioMenor) * 100);
              const agotado = conVariantes ? p.variantes!.every((v) => v.stock === 0) : p.stock === 0;
              const pocos = p.stock != null && p.stock > 0 && p.stock <= 24;
              return (
                <article
                  key={p.id}
                  className={`flex gap-3 rounded-2xl bg-white p-3 shadow-sm ring-2 transition sm:flex-col sm:p-4 ${cant > 0 ? "ring-mag/40" : "ring-transparent"} ${agotado ? "opacity-60" : ""}`}
                >
                  <div className={`relative ${agotado ? "grayscale" : ""}`}>
                    <ProductoImagen forma={p.forma} color={p.color} foto={p.fotoUrl} fluido />
                    {agotado && (
                      <span className="absolute inset-x-0 bottom-2 mx-auto w-fit rounded-full bg-ink px-3 py-1 text-xs font-bold text-white">Agotado</span>
                    )}
                    {descuento > 0 && (
                      <span className="absolute -left-1 -top-1 rounded-full bg-corn px-2 py-0.5 text-xs font-extrabold text-ink shadow sm:left-2 sm:top-2">
                        {escalas.length > 1 ? "hasta " : ""}−{descuento}%
                      </span>
                    )}
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <p className="text-xs font-semibold uppercase tracking-wide text-suave">{p.categoria}</p>
                    <h2 className="font-semibold leading-tight sm:text-lg">{p.nombre}</h2>
                    <dl className="mt-2 grid grid-cols-2 gap-2 text-sm">
                      <div className="rounded-lg bg-crema px-2 py-1.5">
                        <dt className="text-xs text-suave">Por menor</dt>
                        <dd className="font-bold">{soles(p.precioMenor)}</dd>
                      </div>
                      <div className="rounded-lg bg-verde-claro px-2 py-1.5">
                        <dt className="text-xs text-verde">Desde {p.minimoMayor} u.</dt>
                        <dd className="font-bold text-verde">{soles(p.precioMayor)}</dd>
                      </div>
                    </dl>
                    {escalas.length > 1 && (
                      <p className="mt-1.5 text-xs font-semibold text-verde">
                        {escalas.slice(1).map((e) => `${e.desde}+ u.: ${soles(e.precio)}`).join(" · ")}
                      </p>
                    )}
                    {pocos && cant === 0 && (
                      <span className="mt-2 inline-block self-start rounded-full bg-mag/10 px-2 py-0.5 text-xs font-semibold text-mag-oscuro">
                        ¡Quedan {p.stock}!
                      </span>
                    )}
                    {conVariantes && <OpcionesVariantes p={p} />}
                    {!conVariantes && cant > 0 && p.stock != null && cant >= p.stock && (
                      <span className="mt-2 inline-block self-start rounded-full bg-mag/10 px-2 py-0.5 text-xs font-semibold text-mag-oscuro">
                        Máximo disponible: {p.stock}
                      </span>
                    )}
                    {cant > 0 && (
                      <span
                        className={`mt-2 inline-block self-start rounded-full px-2 py-0.5 text-xs font-semibold ${
                          aviso.conMayor ? "bg-verde-claro text-verde" : "bg-corn-claro text-cafe"
                        }`}
                      >
                        {aviso.texto}
                      </span>
                    )}
                    {conVariantes ? (
                      <div className="mt-3 sm:mt-auto sm:pt-3">
                        <button onClick={() => setEligiendo(p.id)} disabled={agotado} className={`h-11 w-full rounded-xl px-4 text-sm font-bold ${cant > 0 ? "border-2 border-mag bg-white text-mag-oscuro" : "bg-mag text-white"} disabled:opacity-50`}>
                          {cant > 0 ? `Cambiar tallas y colores (${cant})` : "Elegir talla y color"}
                        </button>
                      </div>
                    ) : (
                    <div className="mt-3 flex flex-wrap items-center gap-2 sm:mt-auto sm:pt-3">
                      <button onClick={() => cambiar(p.id, -1)} aria-label={`Quitar un ${p.nombre}`} className="btn-cant" disabled={agotado}>−</button>
                      <input
                        disabled={agotado}
                        inputMode="numeric"
                        value={cant}
                        onChange={(e) => fijar(p.id, e.target.value)}
                        aria-label={`Cantidad de ${p.nombre}`}
                        className="h-9 w-14 rounded-lg border border-linea text-center text-base font-bold"
                      />
                      <button onClick={() => cambiar(p.id, 1)} aria-label={`Agregar un ${p.nombre}`} className="btn-cant" disabled={agotado}>+</button>
                      <button onClick={() => cambiar(p.id, 12)} className="btn-cant px-3 text-sm text-mag-oscuro" disabled={agotado}>+1 docena</button>
                    </div>
                    )}
                  </div>
                </article>
              );
            })}
          </main>
        </div>

        {/* Pedido al costado (solo en pantallas grandes) */}
        <aside className="hidden lg:block" aria-label="Tu pedido">
          <div className="sticky top-4 mt-4 max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-3xl bg-white p-5 shadow-sm">
            {resumen}
          </div>
        </aside>
      </div>

      {productoEligiendo && (
        <SelectorVariantes
          p={productoEligiendo}
          carrito={carrito}
          cambiar={cambiar}
          fijar={fijar}
          cerrar={() => setEligiendo(null)}
        />
      )}

      <div id="ubicacion" className="scroll-mt-4">
        <InfoTienda tienda={tienda} />
      </div>

      <footer className="border-t border-linea py-6 text-center text-xs text-suave">
        {!tienda.demo && (
          <div className="mb-3 text-sm">
            <InstalarApp variante="enlace" nombre={tienda.nombre} />
          </div>
        )}
        Catálogo creado con <Link href="/" className="font-semibold text-mag">PedidoMayor</Link>
      </footer>

      {/* Barra del total (celular y tablet) */}
      <div className="fixed inset-x-0 bottom-0 z-20 lg:hidden">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 border-t border-linea bg-white px-4 py-3 pb-[max(12px,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(29,17,22,0.08)] sm:mb-4 sm:rounded-2xl sm:border">
          <div>
            <div className="font-display text-xl font-extrabold">{soles(total)}</div>
            <div className={`text-xs font-semibold ${ahorro > 0 ? "text-verde" : "text-suave"}`}>
              {ahorro > 0 ? `Ahorras ${soles(ahorro)} por mayor` : `${unidades} ${unidades === 1 ? "unidad" : "unidades"}`} · sin envío
            </div>
          </div>
          <button disabled={!unidades} onClick={() => setAbierto(true)} className="btn-principal">
            Ver pedido{unidades > 0 && ` (${unidades})`}
          </button>
        </div>
      </div>

      {/* Hoja del pedido (celular y tablet) */}
      {abierto && (
        <div className="fixed inset-0 z-30 flex items-end justify-center bg-ink/50 lg:hidden" onClick={() => setAbierto(false)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Tu pedido"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-t-3xl bg-white p-5 pb-[max(16px,env(safe-area-inset-bottom))] sm:mb-6 sm:rounded-3xl"
          >
            <div className="mb-1 flex justify-end">
              <button onClick={() => setAbierto(false)} className="h-10 px-2 text-sm font-semibold text-mag-oscuro">
                ← Seguir comprando
              </button>
            </div>
            {resumen}
          </div>
        </div>
      )}
    </div>
  );
}

type ResumenProps = {
  tienda: Tienda;
  lineas: Linea[];
  total: number;
  ahorro: number;
  envio: DatosEnvio;
  setEnvio: (e: DatosEnvio) => void;
  enlace: string;
  alEnviar: () => void;
  vaciar: () => void;
};

function ResumenPedido({ tienda, lineas, total, ahorro, envio, setEnvio, enlace, alEnviar, vaciar }: ResumenProps) {
  const [intentado, setIntentado] = useState(false);
  const [tocados, setTocados] = useState<Record<string, boolean>>({});
  const formulario = useRef<HTMLElement>(null);
  const errores = validarCliente(envio);
  const valido = Object.keys(errores).length === 0;
  const mostrar = (campo: "nombre" | "dni" | "celular") => (intentado || tocados[campo]) && errores[campo];
  const tocar = (campo: string) => setTocados((t) => ({ ...t, [campo]: true }));

  function enviar(e: React.MouseEvent) {
    if (valido) return alEnviar();
    e.preventDefault();
    setIntentado(true);
    const primero = Object.keys(errores)[0];
    formulario.current?.querySelector<HTMLInputElement>(`[name="${primero}"]`)?.focus();
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-xl font-extrabold">Tu pedido</h2>
        {lineas.length > 0 && (
          <button onClick={vaciar} className="text-sm font-semibold text-suave hover:text-mag">Vaciar</button>
        )}
      </div>

      {lineas.length === 0 ? (
        <div className="rounded-2xl border-2 border-dashed border-linea p-6 text-center">
          <p className="text-3xl" aria-hidden="true">🛒</p>
          <p className="mt-2 font-semibold">Aún no elegiste productos</p>
          <p className="mt-1 text-sm text-suave">Toca + o «+1 docena». Desde la cantidad indicada se aplica el precio por mayor.</p>
        </div>
      ) : (
        <section className="rounded-2xl bg-crema p-4">
          {lineas.map((l) => (
            <div key={l.clave} className="flex justify-between gap-3 border-b border-dashed border-linea py-2 first:pt-0 last:border-0">
              <div>
                {l.producto.nombre}
                {l.variante && <span className="ml-1 rounded-md bg-white px-1.5 py-0.5 text-xs font-semibold text-mag-oscuro">{nombreVariante(l.variante)}</span>}
                <div className="text-xs text-suave">
                  {l.cantidad} × {soles(l.precioUnitario)} · {l.esMayor ? "por mayor" : "por menor"}
                </div>
              </div>
              <b className="whitespace-nowrap">{soles(l.subtotal)}</b>
            </div>
          ))}
          {ahorro > 0 && (
            <div className="flex justify-between pt-2 font-semibold text-verde">
              <span>Ahorro por mayor</span>
              <span className="whitespace-nowrap">− {soles(ahorro)}</span>
            </div>
          )}
          <div className="mt-2 flex justify-between border-t border-linea pt-3 font-display text-lg font-extrabold">
            <span>Total</span>
            <span className="whitespace-nowrap">{soles(total)}</span>
          </div>
          <p className="mt-1 text-xs text-suave">Total de los productos. El envío lo cobra la agencia aparte (o la tienda te dice cuánto al confirmar).</p>
        </section>
      )}

      <section ref={formulario} className="space-y-3">
        <div>
          <h3 className="font-display font-extrabold">Tus datos para el envío</h3>
          <p className="text-xs text-suave">La agencia los pide para enviar y entregarte el paquete.</p>
        </div>
        <label className="campo">
          Nombre y apellido
          <input
            name="nombre"
            value={envio.nombre}
            onChange={(e) => setEnvio({ ...envio, nombre: e.target.value })}
            onBlur={() => tocar("nombre")}
            autoComplete="name"
            placeholder="Ej.: María Quispe Mamani"
            aria-invalid={!!mostrar("nombre")}
            className={mostrar("nombre") ? "!border-mag" : ""}
          />
          {mostrar("nombre") && <span className="text-xs text-mag-oscuro">{errores.nombre}</span>}
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="campo">
            DNI
            <input
              name="dni"
              value={envio.dni}
              onChange={(e) => setEnvio({ ...envio, dni: e.target.value.replace(/\D/g, "").slice(0, 8) })}
              onBlur={() => tocar("dni")}
              inputMode="numeric"
              autoComplete="off"
              placeholder="8 dígitos"
              aria-invalid={!!mostrar("dni")}
              className={mostrar("dni") ? "!border-mag" : ""}
            />
            {mostrar("dni") && <span className="text-xs text-mag-oscuro">{errores.dni}</span>}
          </label>
          <label className="campo">
            Nro. de celular
            <input
              name="celular"
              value={envio.celular}
              onChange={(e) => setEnvio({ ...envio, celular: e.target.value.replace(/[^\d ]/g, "").slice(0, 11) })}
              onBlur={() => tocar("celular")}
              inputMode="tel"
              autoComplete="tel-national"
              placeholder="9XX XXX XXX"
              aria-invalid={!!mostrar("celular")}
              className={mostrar("celular") ? "!border-mag" : ""}
            />
            {mostrar("celular") && <span className="text-xs text-mag-oscuro">{errores.celular}</span>}
          </label>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label className="campo">
            Ciudad de destino
            <select value={envio.ciudad} onChange={(e) => setEnvio({ ...envio, ciudad: e.target.value })}>
              {CIUDADES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </label>
          <label className="campo">
            Agencia
            <select value={envio.agencia} onChange={(e) => setEnvio({ ...envio, agencia: e.target.value })}>
              {tienda.agencias.map((a) => <option key={a}>{a}</option>)}
            </select>
          </label>
        </div>
        <fieldset className="campo">
          <legend className="mb-1">Forma de pago</legend>
          <div className="flex flex-wrap gap-2">
            {tienda.pagos.map((p) => (
              <label key={p} className={`flex h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border px-3 text-ink ${envio.pago === p ? "border-mag bg-mag/5" : "border-linea"}`}>
                <input type="radio" name="pago" value={p} checked={envio.pago === p} onChange={() => setEnvio({ ...envio, pago: p })} className="accent-mag" />
                {p}
              </label>
            ))}
          </div>
        </fieldset>
      </section>

      {lineas.length > 0 ? (
        <a href={enlace} target="_blank" rel="noopener noreferrer" className="btn-whatsapp" onClick={enviar}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="mr-2">
            <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.3 14.2c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.1-4.5-3.9-4.7-4.1-.1-.2-1.1-1.5-1.1-2.8 0-1.4.7-2 1-2.3.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.2.1.4 0 .5l-.3.5-.4.4c-.1.1-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.3 2.4 1.5.3.1.5.1.6-.1l.9-1c.2-.3.4-.2.6-.1l1.9.9c.3.1.5.2.5.3.1.1.1.6-.1 1.2z" />
          </svg>
          Enviar pedido por WhatsApp
        </a>
      ) : (
        <button disabled className="btn-whatsapp opacity-40">Enviar pedido por WhatsApp</button>
      )}
      {intentado && !valido ? (
        <p className="text-center text-xs font-semibold text-mag-oscuro" role="alert">Completa tus datos para enviar el pedido.</p>
      ) : (
        <p className="text-center text-xs text-suave">
          Se abrirá WhatsApp con tu pedido ya escrito. La tienda lo recibe y te confirma el pago y el envío. Tus datos solo se usan para
          atender este pedido (<a href="/privacidad" target="_blank" rel="noreferrer" className="font-semibold underline">privacidad</a>).
        </p>
      )}
    </div>
  );
}

// Tallas y colores disponibles, en la tarjeta del producto
function OpcionesVariantes({ p }: { p: Producto }) {
  const vs = p.variantes ?? [];
  const tallas = Array.from(new Set(vs.map((v) => v.talla).filter(Boolean)));
  const colores = Array.from(new Set(vs.map((v) => v.color).filter(Boolean)));
  return (
    <div className="mt-2 space-y-1 text-xs text-suave">
      {tallas.length > 0 && <p><b className="text-ink">Tallas:</b> {tallas.join(", ")}</p>}
      {colores.length > 0 && <p><b className="text-ink">Colores:</b> {colores.join(", ")}</p>}
    </div>
  );
}

type SelectorProps = {
  p: Producto;
  carrito: Carrito;
  cambiar: (clave: string, delta: number) => void;
  fijar: (clave: string, valor: string) => void;
  cerrar: () => void;
};

// Hoja para elegir cuántas unidades de cada talla y color (se pueden mezclar: docena surtida)
function SelectorVariantes({ p, carrito, cambiar, fijar, cerrar }: SelectorProps) {
  const vs = p.variantes ?? [];
  const total = unidadesProducto(p, carrito);
  const aviso = avisoEscala(p, total);
  const precio = precioUnitario(p, total);
  const escalas = escalasDe(p);
  // Agrupar por talla (si hay tallas) para que sea fácil de leer
  const grupos = Array.from(new Set(vs.map((v) => v.talla ?? ""))).map((talla) => ({
    talla,
    items: vs.filter((v) => (v.talla ?? "") === talla),
  }));

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-ink/50 sm:items-center sm:p-6" onClick={cerrar}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-variantes"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92dvh] w-full max-w-lg flex-col rounded-t-3xl bg-white sm:rounded-3xl"
      >
        <div className="flex items-start gap-3 border-b border-linea p-5">
          <div className="min-w-0 flex-1">
            <h2 id="titulo-variantes" className="font-display text-xl font-extrabold leading-tight">{p.nombre}</h2>
            <p className="mt-1 text-sm text-suave">
              {soles(p.precioMenor)} c/u ·{" "}
              <b className="text-verde">{escalas.map((e) => `${soles(e.precio)} desde ${e.desde} u.`).join(" · ")}</b> (puedes mezclar tallas y colores)
            </p>
          </div>
          <button className="h-10 w-10 shrink-0 rounded-full text-2xl text-suave" aria-label="Cerrar" onClick={cerrar}>×</button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {grupos.map((g) => (
            <section key={g.talla || "sin-talla"}>
              {g.talla && <h3 className="mb-2 text-sm font-bold uppercase tracking-wide text-suave">Talla {g.talla}</h3>}
              <ul className="space-y-2">
                {g.items.map((v) => {
                  const clave = claveCarrito(p.id, v.id);
                  const n = carrito[clave] ?? 0;
                  const agotada = v.stock === 0;
                  const etiqueta = g.talla ? v.color ?? `Talla ${v.talla}` : nombreVariante(v);
                  return (
                    <li key={v.id} className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-2 ${n > 0 ? "border-mag bg-mag/5" : "border-linea"} ${agotada ? "opacity-50" : ""}`}>
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{etiqueta}</p>
                        <p className="text-xs text-suave">
                          {agotada ? "Agotado" : v.stock != null && v.stock <= 24 ? `Quedan ${v.stock}` : "Disponible"}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <button className="btn-cant" aria-label={`Quitar uno de ${nombreVariante(v)}`} disabled={agotada || n === 0} onClick={() => cambiar(clave, -1)}>−</button>
                        <input
                          inputMode="numeric"
                          disabled={agotada}
                          value={n}
                          onChange={(e) => fijar(clave, e.target.value)}
                          aria-label={`Cantidad de ${p.nombre} ${nombreVariante(v)}`}
                          className="h-9 w-12 rounded-lg border border-linea text-center text-base font-bold"
                        />
                        <button className="btn-cant" aria-label={`Agregar uno de ${nombreVariante(v)}`} disabled={agotada || (v.stock != null && n >= v.stock)} onClick={() => cambiar(clave, 1)}>+</button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>

        <div className="space-y-2 border-t border-linea p-5 pb-[max(20px,env(safe-area-inset-bottom))]">
          <p className={`text-center text-sm font-semibold ${total === 0 ? "text-suave" : aviso.conMayor ? "text-verde" : "text-cafe"}`}>
            {total === 0 ? "Elige cuántas quieres de cada una" : `${total} unidades · ${aviso.texto}`}
          </p>
          <button className="btn-principal w-full" onClick={cerrar}>{total > 0 ? `Listo · ${soles(total * precio)}` : "Cerrar"}</button>
        </div>
      </div>
    </div>
  );
}
