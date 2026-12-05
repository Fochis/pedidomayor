"use client";

import InstalarApp from "./InstalarApp";
import InfoTienda, { EstadoAbierto, sucursalesDe, tieneHorario } from "./InfoTienda";
import { fotoPorCdn } from "@/lib/fotosCdn";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { TEMA_BASE, variablesTema } from "@/lib/tema";
import ProductoImagen from "./ProductoImagen";
import { CIUDADES, type Producto, type Tienda } from "@/lib/tiendas";
import { crearClienteNavegador } from "@/lib/supabase/cliente";
import {
  ajustarAlStock, avisoEscala, calcularLineas, claveCarrito, escalasDe, linkWhatsApp, precioUnitario, mensajeWhatsApp, nombreVariante, siguienteEscala, soles, totales, unidadesProducto, validarCliente,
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

// Lista de nombres legible: "Shalom, Olva y Marvisur"
function enLista(xs: string[]) {
  return xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} y ${xs[xs.length - 1]}`;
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
      unidades={unidades}
      total={total}
      ahorro={ahorro}
      envio={envio}
      setEnvio={setEnvio}
      enlace={enlace}
      alEnviar={registrar}
      vaciar={() => setCarrito({})}
    />
  );

  const fondoMarca = tema.cabecera === "degradado" ? "bg-gradient-to-br from-mag to-mag-oscuro" : "bg-mag";

  return (
    <div className="min-h-dvh bg-crema" style={variablesTema(tema)}>
      {tienda.demo && (
        <p className="bg-ink px-4 py-2 text-center text-sm text-white">
          <b>Tienda de demostración.</b> Prueba todo con confianza: el pedido no se envía a ninguna tienda real.
        </p>
      )}

      {/* Portada de la tienda */}
      <header className="contenedor pt-3 sm:pt-5">
        <div className={`aparece overflow-hidden rounded-[28px] text-white sm:rounded-[36px] ${fondoMarca}`}>
          <div className="p-5 sm:p-10 lg:p-12">
            <div className="flex items-center gap-4 sm:gap-6">
              {tienda.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={fotoPorCdn(tienda.logoUrl)} alt="" className="h-16 w-16 shrink-0 rounded-[20px] bg-white object-cover sm:h-24 sm:w-24 sm:rounded-[26px]" />
              ) : (
                <span className="grid h-16 w-16 shrink-0 place-items-center rounded-[20px] bg-white font-display text-2xl font-extrabold text-mag sm:h-24 sm:w-24 sm:rounded-[26px] sm:text-4xl" aria-hidden="true">
                  {iniciales(tienda.nombre)}
                </span>
              )}
              <div className="min-w-0">
                <p className="text-sm font-medium text-white/75">Catálogo por mayor</p>
                <h1 className="font-display text-[clamp(1.9rem,5.2vw,4.5rem)] font-extrabold leading-[0.98] [overflow-wrap:anywhere]">{tienda.nombre}</h1>
              </div>
            </div>
            {tienda.descripcion && <p className="mt-4 max-w-2xl text-base text-white/85 sm:mt-6 sm:text-xl">{tienda.descripcion}</p>}

            <dl className="mt-6 grid grid-cols-2 gap-x-4 gap-y-4 border-t border-white/20 pt-5 text-sm sm:mt-10 sm:pt-6 lg:grid-cols-4">
              <div>
                <dt className="text-white/65">Pagos</dt>
                <dd className="mt-0.5 font-semibold">{tienda.pagos.join(" · ")}</dd>
              </div>
              <div>
                <dt className="text-white/65">Envíos a todo el Perú</dt>
                <dd className="mt-0.5 font-semibold">Por {enLista(tienda.agencias.slice(0, 3))}</dd>
              </div>
              <div>
                <dt className="text-white/65">{locales > 0 ? (locales > 1 ? `${locales} tiendas físicas` : "Tienda física") : "Tienda virtual"}</dt>
                <dd className="mt-0.5 font-semibold">
                  {locales > 0 ? (
                    <a href="#ubicacion" className="underline decoration-white/40 underline-offset-4 hover:decoration-white">
                      {tienda.ciudad ? `${tienda.ciudad} · ` : ""}ver ubicación
                    </a>
                  ) : (
                    tienda.ciudad || "Atendemos por WhatsApp"
                  )}
                </dd>
              </div>
              {tieneHorario(tienda) && (
                <div>
                  <dt className="text-white/65">Horario</dt>
                  <dd className="mt-0.5 font-semibold"><EstadoAbierto tienda={tienda} /></dd>
                </div>
              )}
            </dl>
          </div>
        </div>
      </header>

      {ultimo && !tienda.demo && (
        <div className="contenedor pt-3">
          <div className="flex flex-wrap items-center gap-3 rounded-3xl bg-white p-3 pl-5 sm:p-4 sm:pl-6">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-verde-claro text-verde" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 7l9-4 9 4-9 4-9-4z" /><path d="M3 7v10l9 4 9-4V7" /><path d="M12 11v10" /></svg>
            </span>
            <p className="min-w-0 flex-1 text-sm">
              <b>Pedido N.° {ultimo}.</b> Mira en qué va tu pedido y, cuando pagues, sube la captura de tu pago.
            </p>
            <Link href={`/${tienda.slug}/pago/${ultimo}`} className="btn-principal h-10 px-4 text-sm">Ver mi pedido</Link>
            <button onClick={olvidarUltimo} className="grid h-10 w-10 place-items-center rounded-full text-suave hover:bg-niebla" aria-label="Ocultar aviso">✕</button>
          </div>
        </div>
      )}

      {/* Cómo funciona el precio por mayor */}
      <div className="contenedor mt-3">
        <ol className="grid rounded-[24px] bg-white py-1.5 text-sm leading-snug sm:grid-cols-3 sm:gap-3 sm:bg-transparent sm:py-0" aria-label="Cómo comprar">
          {[
            ["Elige", "las cantidades de cada producto"],
            ["Ahorra:", "el precio por mayor se aplica solo"],
            ["Envía", "tu pedido por WhatsApp"],
          ].map(([titulo, texto], n) => (
            <li key={titulo} className="flex items-center gap-3 px-4 py-1.5 sm:rounded-3xl sm:bg-white sm:p-4">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-mag text-xs font-bold text-white sm:h-8 sm:w-8 sm:text-sm">{n + 1}</span>
              <p><b className="text-ink">{titulo}</b> <span className="text-suave">{texto}</span></p>
            </li>
          ))}
        </ol>
      </div>

      <div className="contenedor lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-8 xl:grid-cols-[minmax(0,1fr)_400px] 2xl:gap-10">
        <div className="min-w-0">
          {/* Buscador y categorías: siempre a mano al bajar */}
          <div className="sticky top-0 z-10 -mx-4 bg-crema px-4 pb-3 pt-3 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0 lg:pt-4">
            <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:gap-3">
              <div className="relative lg:w-72 lg:shrink-0">
                <svg className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-suave" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                  <circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" />
                </svg>
                <input
                  type="search"
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  placeholder={`Buscar en ${tienda.productos.length} productos`}
                  aria-label="Buscar producto"
                  className="h-12 w-full rounded-full border border-linea bg-white pl-11 pr-4 text-base text-ink outline-none transition-colors focus:border-ink"
                />
              </div>
              <nav
                className="-mx-4 flex gap-2 overflow-x-auto px-4 [mask-image:linear-gradient(to_right,#000_92%,transparent)] [scrollbar-width:none] sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0 [&::-webkit-scrollbar]:hidden"
                aria-label="Categorías"
              >
                {categorias.map((c) => (
                  <button
                    key={c}
                    onClick={() => setCategoria(c)}
                    aria-pressed={c === categoria}
                    className={`h-10 shrink-0 rounded-full px-4 text-sm font-semibold transition-colors ${
                      c === categoria ? "bg-ink text-white" : "bg-white text-ink hover:bg-niebla"
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </nav>
            </div>
          </div>

          <p className="pb-3 text-sm text-suave" aria-live="polite">
            {visibles.length} {visibles.length === 1 ? "producto" : "productos"}
            {categoria !== "Todos" && <> en <b className="text-ink">{categoria}</b></>}
            {busqueda.trim() && <> con «{busqueda.trim()}»</>}
          </p>

          {/* Productos */}
          <main className="grid gap-3 pb-6 sm:grid-cols-2 sm:gap-4 lg:pb-12 min-[85rem]:grid-cols-3 min-[107.5rem]:grid-cols-4 min-[131.25rem]:grid-cols-5">
            {visibles.length === 0 && (
              <div className="col-span-full rounded-3xl bg-white px-6 py-14 text-center">
                <p className="font-semibold">No encontramos productos con ese nombre</p>
                <p className="mt-1 text-sm text-suave">Prueba con otra palabra o mira todas las categorías.</p>
                <button className="btn-secundario mt-4" onClick={() => { setBusqueda(""); setCategoria("Todos"); }}>Ver todo</button>
              </div>
            )}
            {visibles.map((p) => (
              <TarjetaProducto
                key={p.id}
                p={p}
                cant={unidadesProducto(p, carrito)}
                cambiar={cambiar}
                fijar={fijar}
                elegir={() => setEligiendo(p.id)}
              />
            ))}
          </main>
        </div>

        {/* Pedido al costado (solo en pantallas grandes) */}
        <aside className="hidden lg:block" aria-label="Tu pedido">
          <div className="sticky top-4 mt-4 max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-[28px] bg-white p-6 [scrollbar-width:thin]">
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

      <footer className="contenedor pb-32 pt-4 lg:pb-12">
        <div className="flex flex-col items-center gap-3 border-t border-linea pt-8 text-center text-sm text-suave">
          {!tienda.demo && <InstalarApp variante="enlace" nombre={tienda.nombre} />}
          <p>
            Catálogo de <b className="text-ink">{tienda.nombre}</b> · hecho con{" "}
            <Link href="/" className="font-semibold text-ink underline decoration-linea underline-offset-4 hover:decoration-ink">PedidoMayor</Link>
          </p>
        </div>
      </footer>

      {/* Barra del total (celular y tablet) */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 px-3 pb-[max(12px,env(safe-area-inset-bottom))] lg:hidden">
        <div className="pointer-events-auto mx-auto flex max-w-xl items-center gap-3 rounded-[26px] bg-ink p-2 pl-5 text-white shadow-[0_12px_40px_rgba(20,17,20,0.28)]">
          <div className="min-w-0 flex-1">
            <div className="font-display text-xl font-extrabold tabular-nums leading-tight">{soles(total)}</div>
            <div className={`truncate text-xs font-medium ${ahorro > 0 ? "text-[#7fe0a6]" : "text-white/65"}`}>
              {ahorro > 0 ? `Ahorras ${soles(ahorro)} por mayor` : unidades ? `${unidades} ${unidades === 1 ? "unidad" : "unidades"} · sin envío` : "Aún no elegiste productos"}
            </div>
          </div>
          <button
            disabled={!unidades}
            onClick={() => setAbierto(true)}
            className="inline-flex h-12 shrink-0 items-center gap-2 rounded-full bg-white px-5 font-semibold text-ink transition active:scale-[0.98] disabled:opacity-40"
          >
            Ver pedido
            {unidades > 0 && <span className="grid h-6 min-w-6 place-items-center rounded-full bg-mag px-1.5 text-xs font-bold text-white tabular-nums">{unidades}</span>}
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
            className="hoja max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-t-[28px] bg-white p-5 pb-[max(16px,env(safe-area-inset-bottom))] sm:mb-6 sm:rounded-[28px]"
          >
            <div className="mx-auto -mt-1 mb-3 h-1.5 w-10 rounded-full bg-linea" aria-hidden="true" />
            <div className="mb-1 flex justify-end">
              <button onClick={() => setAbierto(false)} className="h-10 rounded-full bg-niebla px-4 text-sm font-semibold">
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

// Control de cantidad: [ − 12 + ]
type CantidadProps = {
  valor: number;
  nombre: string;
  menos: () => void;
  mas: () => void;
  fijar: (v: string) => void;
  deshabilitado?: boolean;
  sinMas?: boolean;
  chico?: boolean;
};

function Cantidad({ valor, nombre, menos, mas, fijar, deshabilitado, sinMas, chico }: CantidadProps) {
  const boton = `grid ${chico ? "h-8 w-8" : "h-9 w-9"} place-items-center rounded-full text-lg font-bold text-ink transition hover:bg-white active:scale-90 disabled:opacity-35 disabled:hover:bg-transparent`;
  return (
    <div className={`inline-flex shrink-0 items-center rounded-full bg-niebla p-1 ${deshabilitado ? "opacity-50" : ""}`}>
      <button type="button" onClick={menos} aria-label={`Quitar uno de ${nombre}`} className={boton} disabled={deshabilitado || valor === 0}>−</button>
      <input
        disabled={deshabilitado}
        inputMode="numeric"
        value={valor}
        onChange={(e) => fijar(e.target.value)}
        onFocus={(e) => e.target.select()}
        aria-label={`Cantidad de ${nombre}`}
        className={`${chico ? "h-8 w-10" : "h-9 w-11"} bg-transparent text-center text-base font-bold tabular-nums outline-none`}
      />
      <button type="button" onClick={mas} aria-label={`Agregar uno de ${nombre}`} className={boton} disabled={deshabilitado || sinMas}>+</button>
    </div>
  );
}

type TarjetaProps = {
  p: Producto;
  cant: number;
  cambiar: (clave: string, delta: number) => void;
  fijar: (clave: string, valor: string) => void;
  elegir: () => void;
};

function TarjetaProducto({ p, cant, cambiar, fijar, elegir }: TarjetaProps) {
  const conVariantes = !!p.variantes?.length;
  const aviso = avisoEscala(p, cant);
  const escalas = escalasDe(p);
  const mejor = escalas[escalas.length - 1].precio;
  const descuento = Math.round((1 - mejor / p.precioMenor) * 100);
  const agotado = conVariantes ? p.variantes!.every((v) => v.stock === 0) : p.stock === 0;
  const pocos = p.stock != null && p.stock > 0 && p.stock <= 24;
  const alTope = !conVariantes && p.stock != null && cant >= p.stock;
  // Barra de avance hacia el siguiente precio (o llena si ya tiene el mejor)
  const meta = siguienteEscala(p, cant)?.desde;
  const avance = meta ? Math.min(100, (cant / meta) * 100) : 100;

  return (
    <article
      className={`grid grid-cols-[104px_minmax(0,1fr)] content-start gap-x-3 gap-y-3 rounded-[24px] bg-white p-3 ring-2 transition-shadow sm:flex sm:flex-col sm:gap-0 sm:rounded-[28px] ${
        cant > 0 ? "ring-mag" : "ring-transparent"
      }`}
    >
      <div className={`relative ${agotado ? "opacity-60 grayscale" : ""}`}>
        <ProductoImagen forma={p.forma} color={p.color} foto={p.fotoUrl} fluido />
        {descuento > 0 && !agotado && (
          <span className="absolute left-1.5 top-1.5 rounded-full bg-corn px-2 py-0.5 text-[11px] font-bold text-ink sm:left-3 sm:top-3 sm:px-2.5 sm:py-1 sm:text-xs">
            {escalas.length > 1 ? "hasta " : ""}−{descuento}%
          </span>
        )}
        {agotado && (
          <span className="absolute inset-x-0 bottom-2 mx-auto w-fit rounded-full bg-ink px-3 py-1 text-xs font-bold text-white">Agotado</span>
        )}
        {cant > 0 && (
          <span className="absolute right-1.5 top-1.5 grid h-7 min-w-7 place-items-center rounded-full bg-mag px-2 text-xs font-bold text-white tabular-nums sm:right-3 sm:top-3 sm:h-8 sm:min-w-8 sm:text-sm" aria-hidden="true">
            {cant}
          </span>
        )}
      </div>

      <div className={`min-w-0 sm:mt-4 sm:px-1 ${agotado ? "opacity-60" : ""}`}>
        <p className="text-xs text-suave sm:text-[13px]">{p.categoria}</p>
        <h2 className="mt-0.5 font-semibold leading-snug sm:text-[17px]">{p.nombre}</h2>
        <p className="mt-2 flex flex-wrap items-baseline gap-x-1.5">
          <span className="font-display text-[1.4rem] font-extrabold tabular-nums leading-none text-verde sm:text-[1.6rem]">{soles(p.precioMayor)}</span>
          <span className="text-xs font-semibold text-verde">desde {p.minimoMayor} u.</span>
        </p>
        <p className="mt-1 text-xs text-suave sm:text-[13px]">
          Por menor <span className="font-semibold text-ink">{soles(p.precioMenor)}</span>
          {escalas.length > 1 && (
            <span className="text-verde"> · {escalas.slice(1).map((e) => `${e.desde}+: ${soles(e.precio)}`).join(" · ")}</span>
          )}
        </p>
        {conVariantes && <OpcionesVariantes p={p} />}
        {pocos && cant === 0 && !agotado && <p className="mt-1.5 text-xs font-semibold text-mag-oscuro">Quedan {p.stock}</p>}
        {alTope && cant > 0 && <p className="mt-1.5 text-xs font-semibold text-mag-oscuro">Máximo disponible: {p.stock}</p>}
      </div>

      <div className="col-span-2 sm:mt-auto sm:px-1 sm:pb-1 sm:pt-4">
        {cant > 0 && (
          <div className="mb-3">
            <div className="h-1.5 overflow-hidden rounded-full bg-niebla" aria-hidden="true">
              <div className={`h-full rounded-full transition-[width] duration-500 ease-[var(--ease-suave)] ${aviso.conMayor ? "bg-verde" : "bg-corn"}`} style={{ width: `${avance}%` }} />
            </div>
            <p className={`mt-1.5 text-xs font-semibold ${aviso.conMayor ? "text-verde" : "text-cafe"}`}>{aviso.texto}</p>
          </div>
        )}
        {conVariantes ? (
          <button
            onClick={elegir}
            disabled={agotado}
            className={`h-11 w-full rounded-full px-4 text-sm font-semibold transition active:scale-[0.98] disabled:opacity-50 ${
              cant > 0 ? "bg-niebla text-ink hover:bg-linea" : "border border-linea text-ink hover:border-ink"
            }`}
          >
            {cant > 0 ? `Cambiar tallas y colores (${cant})` : "Elegir talla y color"}
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <Cantidad
              valor={cant}
              nombre={p.nombre}
              menos={() => cambiar(p.id, -1)}
              mas={() => cambiar(p.id, 1)}
              fijar={(v) => fijar(p.id, v)}
              deshabilitado={agotado}
              sinMas={alTope}
            />
            <button
              onClick={() => cambiar(p.id, 12)}
              disabled={agotado || alTope}
              className="h-11 min-w-0 flex-1 whitespace-nowrap rounded-full border border-linea px-2 text-sm font-semibold text-ink transition hover:border-ink active:scale-[0.98] disabled:opacity-40"
            >
              +1 docena
            </button>
          </div>
        )}
      </div>
    </article>
  );
}

type ResumenProps = {
  tienda: Tienda;
  lineas: Linea[];
  unidades: number;
  total: number;
  ahorro: number;
  envio: DatosEnvio;
  setEnvio: (e: DatosEnvio) => void;
  enlace: string;
  alEnviar: () => void;
  vaciar: () => void;
};

function ResumenPedido({ tienda, lineas, unidades, total, ahorro, envio, setEnvio, enlace, alEnviar, vaciar }: ResumenProps) {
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
    <div className="space-y-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-display text-2xl font-extrabold">
          Tu pedido
          {unidades > 0 && <span className="ml-2 text-base font-semibold text-suave">{unidades} {unidades === 1 ? "unidad" : "unidades"}</span>}
        </h2>
        {lineas.length > 0 && (
          <button onClick={vaciar} className="text-sm font-semibold text-suave hover:text-mag">Vaciar</button>
        )}
      </div>

      {lineas.length === 0 ? (
        <div className="rounded-3xl bg-crema p-6 text-center">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-white text-suave" aria-hidden="true">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 7h12l-1 13H7L6 7z" /><path d="M9 7a3 3 0 0 1 6 0" /></svg>
          </span>
          <p className="mt-3 font-semibold">Aún no elegiste productos</p>
          <p className="mt-1 text-sm text-suave">Toca + o «+1 docena». Desde la cantidad indicada se aplica el precio por mayor.</p>
        </div>
      ) : (
        <section>
          <ul className="divide-y divide-linea">
            {lineas.map((l) => (
              <li key={l.clave} className="flex items-center gap-3 py-3 first:pt-0">
                <ProductoImagen forma={l.producto.forma} color={l.producto.color} foto={l.producto.fotoUrl} size={48} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">
                    {l.producto.nombre}
                  </p>
                  <p className="text-xs text-suave">
                    {l.variante && <span className="mr-1 rounded-full bg-niebla px-2 py-0.5 font-semibold text-ink">{nombreVariante(l.variante)}</span>}
                    {l.cantidad} × {soles(l.precioUnitario)} · <span className={l.esMayor ? "font-semibold text-verde" : ""}>{l.esMayor ? "por mayor" : "por menor"}</span>
                  </p>
                </div>
                <b className="whitespace-nowrap text-sm tabular-nums">{soles(l.subtotal)}</b>
              </li>
            ))}
          </ul>
          <div className="mt-3 space-y-1.5 rounded-3xl bg-crema p-4">
            {ahorro > 0 && (
              <div className="flex justify-between text-sm font-semibold text-verde">
                <span>Ahorro por mayor</span>
                <span className="whitespace-nowrap tabular-nums">− {soles(ahorro)}</span>
              </div>
            )}
            <div className="flex items-baseline justify-between">
              <span className="font-semibold">Total</span>
              <span className="whitespace-nowrap font-display text-3xl font-extrabold tabular-nums">{soles(total)}</span>
            </div>
            <p className="text-xs text-suave">Total de los productos. El envío lo cobra la agencia aparte (o la tienda te dice cuánto al confirmar).</p>
          </div>
        </section>
      )}

      <section ref={formulario} className="space-y-3">
        <div>
          <h3 className="font-display text-lg font-extrabold">Tus datos para el envío</h3>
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
          <legend className="mb-1.5">Forma de pago</legend>
          <div className="flex flex-wrap gap-2">
            {tienda.pagos.map((p) => (
              <label
                key={p}
                className={`flex h-11 flex-1 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-full border px-4 font-semibold transition-colors has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-corn ${
                  envio.pago === p ? "border-ink bg-ink text-white" : "border-linea text-ink hover:border-suave/50"
                }`}
              >
                <input type="radio" name="pago" value={p} checked={envio.pago === p} onChange={() => setEnvio({ ...envio, pago: p })} className="sr-only" />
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
    <div className="mt-2 space-y-0.5 text-xs text-suave">
      {tallas.length > 0 && <p><span className="font-semibold text-ink">Tallas</span> {tallas.join(" · ")}</p>}
      {colores.length > 0 && <p><span className="font-semibold text-ink">Colores</span> {colores.join(" · ")}</p>}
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
  const meta = siguienteEscala(p, total)?.desde;
  const avance = meta ? Math.min(100, (total / meta) * 100) : 100;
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
        className="hoja flex max-h-[92dvh] w-full max-w-lg flex-col rounded-t-[28px] bg-white sm:rounded-[28px]"
      >
        <div className="flex items-start gap-4 p-5 pb-4">
          <ProductoImagen forma={p.forma} color={p.color} foto={p.fotoUrl} size={64} />
          <div className="min-w-0 flex-1">
            <h2 id="titulo-variantes" className="font-display text-xl font-extrabold leading-tight">{p.nombre}</h2>
            <p className="mt-1 text-sm text-suave">
              {soles(p.precioMenor)} c/u ·{" "}
              <b className="text-verde">{escalas.map((e) => `${soles(e.precio)} desde ${e.desde} u.`).join(" · ")}</b>
            </p>
            <p className="text-xs text-suave">Puedes mezclar tallas y colores para llegar al precio por mayor.</p>
          </div>
          <button className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-niebla text-xl text-ink" aria-label="Cerrar" onClick={cerrar}>×</button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto border-t border-linea p-5">
          {grupos.map((g) => (
            <section key={g.talla || "sin-talla"}>
              {g.talla && <h3 className="mb-2 text-sm font-semibold text-suave">Talla <span className="text-ink">{g.talla}</span></h3>}
              <ul className="space-y-2">
                {g.items.map((v) => {
                  const clave = claveCarrito(p.id, v.id);
                  const n = carrito[clave] ?? 0;
                  const agotada = v.stock === 0;
                  const etiqueta = g.talla ? v.color ?? `Talla ${v.talla}` : nombreVariante(v);
                  return (
                    <li
                      key={v.id}
                      className={`flex items-center justify-between gap-3 rounded-2xl py-2 pl-4 pr-2 ring-2 transition ${n > 0 ? "bg-white ring-mag" : "bg-crema ring-transparent"} ${agotada ? "opacity-50" : ""}`}
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{etiqueta}</p>
                        <p className="text-xs text-suave">
                          {agotada ? "Agotado" : v.stock != null && v.stock <= 24 ? `Quedan ${v.stock}` : "Disponible"}
                        </p>
                      </div>
                      <Cantidad
                        chico
                        valor={n}
                        nombre={`${p.nombre} ${nombreVariante(v)}`}
                        menos={() => cambiar(clave, -1)}
                        mas={() => cambiar(clave, 1)}
                        fijar={(x) => fijar(clave, x)}
                        deshabilitado={agotada}
                        sinMas={v.stock != null && n >= v.stock}
                      />
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>

        <div className="space-y-3 border-t border-linea p-5 pb-[max(20px,env(safe-area-inset-bottom))]">
          {total > 0 && (
            <div className="h-1.5 overflow-hidden rounded-full bg-niebla" aria-hidden="true">
              <div className={`h-full rounded-full transition-[width] duration-500 ${aviso.conMayor ? "bg-verde" : "bg-corn"}`} style={{ width: `${avance}%` }} />
            </div>
          )}
          <p className={`text-center text-sm font-semibold ${total === 0 ? "text-suave" : aviso.conMayor ? "text-verde" : "text-cafe"}`}>
            {total === 0 ? "Elige cuántas quieres de cada una" : `${total} unidades · ${aviso.texto}`}
          </p>
          <button className="btn-principal w-full" onClick={cerrar}>{total > 0 ? `Listo · ${soles(total * precio)}` : "Cerrar"}</button>
        </div>
      </div>
    </div>
  );
}
