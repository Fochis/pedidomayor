import Link from "next/link";
import Logo from "@/components/Logo";
import { PLANES, type Plan } from "@/lib/planes";

const PASOS = [
  { n: "1", titulo: "Sube tus productos", texto: "Foto desde tu celular, precio por menor, precio por mayor y desde cuántas unidades aplica." },
  { n: "2", titulo: "Comparte tu link", texto: "Pásalo por WhatsApp, Facebook o TikTok. Tus clientes ven tu catálogo sin descargar nada." },
  { n: "3", titulo: "Recibe pedidos listos", texto: "Te llegan por WhatsApp con cantidades, total, ciudad, agencia y forma de pago." },
];

const BENEFICIOS = [
  { icono: "🏷️", titulo: "Precio por mayor automático", texto: "Al llegar a la cantidad, el precio cambia solo y el cliente ve cuánto ahorra." },
  { icono: "💬", titulo: "Pedidos por WhatsApp", texto: "Sin apps nuevas: el pedido llega escrito y ordenado a tu WhatsApp." },
  { icono: "🚚", titulo: "Envíos a todo el Perú", texto: "Tu cliente elige su ciudad y la agencia: Shalom, Olva, Marvisur y más." },
  { icono: "📱", titulo: "Hecho para el celular", texto: "Tú subes productos desde el celular; tus clientes compran desde el suyo." },
  { icono: "💳", titulo: "Yape, Plin y transferencia", texto: "Indicas cómo cobras y el cliente lo elige en su pedido." },
  { icono: "🔗", titulo: "Tu propio link", texto: "Un catálogo con el nombre de tu negocio, listo para compartir." },
];

const PREGUNTAS = [
  { p: "¿Cuánto cuesta?", r: "Mientras la aplicación está en desarrollo, los dos planes son gratis: el plan Gratis hasta 30 productos y el plan Pro, que nos pides desde tu panel. Te avisaremos con tiempo antes de cualquier cambio." },
  { p: "¿Mis clientes tienen que descargar algo?", r: "No. Abren tu link desde el navegador del celular, eligen productos y envían el pedido por WhatsApp." },
  { p: "¿Necesito saber de tecnología?", r: "No. Si sabes usar WhatsApp, puedes usar PedidoMayor. Creas tu tienda en menos de 5 minutos." },
  { p: "¿Sirve para cualquier rubro?", r: "Sí: textiles, calzado, abarrotes, bazar, cosméticos… cualquier negocio que venda por menor y por mayor." },
];

export default function Inicio() {
  return (
    <div className="min-h-dvh bg-crema text-ink">
      {/* Navegación */}
      <header className="sticky top-0 z-20 border-b border-linea/70 bg-crema/90 backdrop-blur">
        <nav className="contenedor flex h-16 items-center justify-between gap-4">
          <Logo />
          <div className="hidden items-center gap-6 text-sm font-semibold text-suave md:flex">
            <a href="#como" className="hover:text-mag">Cómo funciona</a>
            <a href="#beneficios" className="hover:text-mag">Beneficios</a>
            <a href="#planes" className="hover:text-mag">Planes</a>
            <a href="#preguntas" className="hover:text-mag">Preguntas</a>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/entrar" className="hidden h-10 items-center rounded-xl px-3 text-sm font-semibold text-ink hover:bg-white sm:inline-flex">
              Entrar
            </Link>
            <Link href="/entrar" className="inline-flex h-10 items-center rounded-xl bg-mag px-4 text-sm font-semibold text-white hover:bg-mag-oscuro">
              Crear catálogo
            </Link>
          </div>
        </nav>
      </header>

      {/* Portada */}
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute -right-40 -top-40 h-[520px] w-[520px] rounded-full bg-mag/10" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-32 -left-32 h-80 w-80 rounded-full bg-corn/20" aria-hidden="true" />
        <div className="contenedor relative grid items-center gap-10 py-12 md:py-16 lg:grid-cols-[1.1fr_0.9fr] lg:py-24">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-xs font-bold text-mag shadow-sm">
              <span className="h-2 w-2 rounded-full bg-mag" aria-hidden="true" /> Aplicación en desarrollo · gratis
            </p>
            <h1 className="mt-5 font-display text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl">
              Tu catálogo mayorista,<br className="hidden sm:block" />{" "}
              <span className="text-mag">pedidos por WhatsApp</span> desde todo el Perú
            </h1>
            <p className="mt-5 max-w-xl text-lg text-suave">
              Sube tus productos con precio por menor y por mayor. Tus clientes cotizan solos, ven cuánto ahorran
              y te envían el pedido listo, con ciudad y agencia de envío.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link href="/entrar" className="inline-flex h-13 items-center justify-center rounded-xl bg-mag px-6 text-base font-semibold text-white shadow-lg shadow-mag/20 hover:bg-mag-oscuro">
                Crear mi catálogo gratis
              </Link>
              <Link href="/textiles-ejemplo" className="inline-flex h-13 items-center justify-center rounded-xl border border-linea bg-white px-6 text-base font-semibold hover:border-ink/40">
                Ver tienda de ejemplo →
              </Link>
            </div>
            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold text-suave">
              <li>✓ Sin descargar apps</li>
              <li>✓ Listo en 5 minutos</li>
              <li>✓ Yape y Plin</li>
            </ul>
          </div>

          <VistaCelular />
        </div>
      </section>

      {/* Cómo funciona */}
      <section id="como" className="scroll-mt-20 bg-white py-16 lg:py-24">
        <div className="contenedor">
          <p className="text-sm font-bold uppercase tracking-wider text-mag">Cómo funciona</p>
          <h2 className="mt-2 max-w-2xl font-display text-3xl font-extrabold sm:text-4xl">De tu almacén al WhatsApp de tu cliente, en 3 pasos</h2>
          <ol className="mt-10 grid gap-6 md:grid-cols-3">
            {PASOS.map((p) => (
              <li key={p.n} className="relative rounded-3xl bg-crema p-6">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-mag font-display text-xl font-extrabold text-white">{p.n}</span>
                <h3 className="mt-4 font-display text-xl font-extrabold">{p.titulo}</h3>
                <p className="mt-2 text-suave">{p.texto}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Beneficios */}
      <section id="beneficios" className="scroll-mt-20 py-16 lg:py-24">
        <div className="contenedor">
          <p className="text-sm font-bold uppercase tracking-wider text-mag">Beneficios</p>
          <h2 className="mt-2 max-w-2xl font-display text-3xl font-extrabold sm:text-4xl">Deja de cotizar uno por uno</h2>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {BENEFICIOS.map((b) => (
              <div key={b.titulo} className="rounded-3xl border border-linea bg-white p-6 transition hover:-translate-y-0.5 hover:shadow-md">
                <span className="text-3xl" aria-hidden="true">{b.icono}</span>
                <h3 className="mt-3 font-display text-lg font-extrabold">{b.titulo}</h3>
                <p className="mt-1 text-suave">{b.texto}</p>
              </div>
            ))}
          </div>

          {/* Antes y después */}
          <div className="mt-12 grid gap-4 md:grid-cols-2">
            <div className="rounded-3xl bg-white p-6 ring-1 ring-linea">
              <h3 className="font-display text-lg font-extrabold text-suave">Sin PedidoMayor</h3>
              <ul className="mt-3 space-y-2 text-suave">
                <li>✗ Mandar fotos y precios a cada cliente</li>
                <li>✗ Calcular a mano el precio por docena</li>
                <li>✗ Preguntar ciudad, agencia y forma de pago</li>
                <li>✗ Pedidos desordenados entre muchos chats</li>
              </ul>
            </div>
            <div className="rounded-3xl bg-mag p-6 text-white">
              <h3 className="font-display text-lg font-extrabold">Con PedidoMayor</h3>
              <ul className="mt-3 space-y-2 text-white/90">
                <li>✓ Un solo link con todo tu catálogo</li>
                <li>✓ Precio por mayor calculado al instante</li>
                <li>✓ El cliente elige ciudad, agencia y pago</li>
                <li>✓ Cada pedido llega completo y ordenado</li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Planes */}
      <section id="planes" className="scroll-mt-20 py-16 lg:py-24">
        <div className="contenedor">
          <p className="text-sm font-bold uppercase tracking-wider text-mag">Planes</p>
          <h2 className="mt-2 max-w-2xl font-display text-3xl font-extrabold sm:text-4xl">Empieza gratis, crece cuando lo necesites</h2>
          <div className="mt-10 grid gap-4 md:grid-cols-2">
            {(["gratis", "pro"] as Plan[]).map((p) => (
              <div key={p} className={`flex flex-col rounded-3xl p-6 ${p === "pro" ? "bg-mag text-white" : "border border-linea bg-white"}`}>
                <h3 className="font-display text-2xl font-extrabold">{PLANES[p].nombre}</h3>
                <p className={`mt-1 font-semibold ${p === "pro" ? "text-corn" : "text-mag"}`}>{PLANES[p].precio}</p>
                <ul className={`mt-4 flex-1 space-y-2 ${p === "pro" ? "text-white/90" : "text-suave"}`}>
                  {PLANES[p].incluye.map((x) => <li key={x}>✓ {x}</li>)}
                </ul>
                <Link
                  href="/entrar"
                  className={`mt-6 inline-flex h-12 items-center justify-center rounded-xl px-6 font-bold ${p === "pro" ? "bg-corn text-ink hover:brightness-95" : "bg-mag text-white hover:bg-mag-oscuro"}`}
                >
                  {p === "pro" ? "Crear mi catálogo y pedir Pro" : "Crear mi catálogo gratis"}
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Preguntas */}
      <section id="preguntas" className="scroll-mt-20 bg-white py-16 lg:py-24">
        <div className="contenedor grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <p className="text-sm font-bold uppercase tracking-wider text-mag">Preguntas frecuentes</p>
            <h2 className="mt-2 font-display text-3xl font-extrabold sm:text-4xl">¿Tienes dudas?</h2>
            <p className="mt-3 text-suave">Estamos construyendo PedidoMayor junto a negocios mayoristas. Si algo te falta, cuéntanos.</p>
          </div>
          <div className="space-y-3">
            {PREGUNTAS.map((q) => (
              <details key={q.p} className="group rounded-2xl bg-crema p-5 open:bg-white open:ring-1 open:ring-linea">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold">
                  {q.p}
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-white text-mag transition group-open:rotate-45" aria-hidden="true">+</span>
                </summary>
                <p className="mt-3 text-suave">{q.r}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Llamado final */}
      <section className="py-16 lg:py-24">
        <div className="contenedor">
          <div className="relative overflow-hidden rounded-[2rem] bg-ink px-6 py-12 text-center text-white sm:px-12">
            <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-mag/40" aria-hidden="true" />
            <div className="pointer-events-none absolute -bottom-24 -left-10 h-56 w-56 rounded-full bg-corn/25" aria-hidden="true" />
            <h2 className="relative font-display text-3xl font-extrabold sm:text-4xl">Empieza a recibir pedidos por mayor hoy</h2>
            <p className="relative mx-auto mt-3 max-w-xl text-white/80">Crea tu catálogo gratis y compártelo con tus clientes de todo el Perú.</p>
            <Link href="/entrar" className="relative mt-8 inline-flex h-13 items-center justify-center rounded-xl bg-corn px-8 text-base font-bold text-ink hover:brightness-95">
              Crear mi catálogo gratis
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-linea py-8">
        <div className="contenedor flex flex-col items-center justify-between gap-4 text-sm text-suave sm:flex-row">
          <Logo />
          <p>Aplicación en desarrollo para negocios mayoristas de todo el Perú.</p>
          <nav className="flex gap-4 font-semibold" aria-label="Legal">
            <Link href="/terminos" className="hover:text-mag">Términos de uso</Link>
            <Link href="/privacidad" className="hover:text-mag">Privacidad</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}

// Celular de muestra hecho con HTML (sin imágenes), para enseñar cómo se ve un catálogo.
function VistaCelular() {
  const productos = [
    { nombre: "Polera algodón", menor: "15.00", mayor: "12.00", cant: 12, color: "#2a9d8f" },
    { nombre: "Chompa alpaca", menor: "35.00", mayor: "25.00", cant: 6, color: "#b0124f" },
    { nombre: "Gorro tejido", menor: "12.00", mayor: "8.00", cant: 24, color: "#d99a00" },
  ];
  return (
    <div className="relative mx-auto w-full max-w-[340px]" aria-hidden="true">
      <div className="rounded-[2.6rem] bg-ink p-3 shadow-2xl shadow-ink/30">
        <div className="overflow-hidden rounded-[2rem] bg-crema">
          <div className="bg-mag px-4 pb-4 pt-6 text-white">
            <div className="mx-auto mb-3 h-1.5 w-16 rounded-full bg-white/30" />
            <p className="font-display text-lg font-extrabold">Textiles Andinos</p>
            <p className="text-xs text-white/80">Catálogo mayorista · envíos a todo el Perú</p>
          </div>
          <div className="space-y-2 p-3">
            {productos.map((p) => (
              <div key={p.nombre} className="flex items-center gap-3 rounded-2xl bg-white p-2.5 shadow-sm">
                <div className="h-12 w-12 shrink-0 rounded-xl" style={{ background: `${p.color}33` }}>
                  <div className="m-3 h-6 w-6 rounded-md" style={{ background: p.color }} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{p.nombre}</p>
                  <p className="text-[11px] text-suave">S/ {p.menor} · <b className="text-verde">S/ {p.mayor}</b> x mayor</p>
                </div>
                <span className={`rounded-lg px-2 py-1 text-xs font-bold ${p.cant >= 12 ? "bg-verde-claro text-verde" : "bg-corn-claro text-cafe"}`}>
                  {p.cant}
                </span>
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between border-t border-linea bg-white px-4 py-3">
            <div>
              <p className="font-display font-extrabold">S/ 546.00</p>
              <p className="text-[11px] font-semibold text-verde">Ahorras S/ 132.00</p>
            </div>
            <span className="rounded-xl bg-wa px-3 py-2 text-xs font-semibold text-white">Pedir por WhatsApp</span>
          </div>
        </div>
      </div>
      {/* Burbuja de WhatsApp */}
      <div className="absolute -bottom-16 -left-4 w-56 rotate-[-3deg] rounded-2xl rounded-bl-sm bg-[#dcf8c6] p-3 text-xs text-ink shadow-xl sm:-left-12">
        <p className="font-semibold">Nuevo pedido 🛍️</p>
        <p className="mt-1">12 × Polera algodón (por mayor)<br />24 × Gorro tejido (por mayor)<br />Envío: Arequipa por Shalom</p>
      </div>
      {/* Etiqueta de ahorro */}
      <div className="absolute -right-3 top-24 rotate-6 rounded-2xl bg-corn px-3 py-2 text-center font-display text-sm font-extrabold text-ink shadow-lg sm:-right-8">
        −20%<br /><span className="font-sans text-[10px] font-semibold">por docena</span>
      </div>
    </div>
  );
}
