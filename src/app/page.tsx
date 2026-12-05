import Link from "next/link";
import Logo from "@/components/Logo";
import Cotizador from "@/components/inicio/Cotizador";
import { PLANES, type Plan } from "@/lib/planes";

const PASOS = [
  { titulo: "Sube tus productos", texto: "Una foto desde tu celular, el precio por menor, el precio por mayor y desde cuántas unidades aplica. Con tallas, colores y stock." },
  { titulo: "Comparte tu link", texto: "Pásalo por WhatsApp, Facebook o TikTok. Tus clientes abren tu catálogo en el navegador, sin descargar nada." },
  { titulo: "Recibe pedidos completos", texto: "Te llegan por WhatsApp con cantidades, total, ciudad, agencia y forma de pago. Tú solo confirmas y envías." },
];

const FUNCIONES = [
  { titulo: "Precio por mayor automático", texto: "Al llegar a la cantidad, el precio cambia solo y el cliente ve cuánto ahorra." },
  { titulo: "Envíos a todo el Perú", texto: "Tu cliente elige su ciudad y la agencia: Shalom, Olva, Marvisur y más." },
  { titulo: "Yape, Plin y transferencia", texto: "Indicas cómo cobras; el cliente sube la captura de su pago y tú la ves en el pedido." },
  { titulo: "Stock que se cuida solo", texto: "Cada pedido aparta sus unidades. Si no pagan a tiempo, vuelven al catálogo." },
  { titulo: "Tu cliente sigue su pedido", texto: "Ve si ya pagó, si ya salió y su número de guía, sin escribirte para preguntar." },
  { titulo: "Ventas y clientes en Excel", texto: "Resumen de lo que vendes, tus mejores clientes y todo descargable." },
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
      <header className="sticky top-0 z-20 bg-crema">
        <nav className="contenedor flex h-16 items-center justify-between gap-4 lg:h-20">
          <Logo />
          <div className="hidden items-center gap-8 text-[15px] font-medium md:flex">
            <a href="#como" className="transition-colors hover:text-mag">Cómo funciona</a>
            <a href="#funciones" className="transition-colors hover:text-mag">Funciones</a>
            <a href="#planes" className="transition-colors hover:text-mag">Planes</a>
            <a href="#preguntas" className="transition-colors hover:text-mag">Preguntas</a>
          </div>
          <div className="flex items-center gap-1">
            <Link href="/entrar" className="hidden h-10 items-center rounded-full px-4 text-[15px] font-medium transition-colors hover:bg-niebla sm:inline-flex">
              Entrar
            </Link>
            <Link href="/entrar" className="inline-flex h-10 items-center rounded-full bg-ink px-5 text-[15px] font-semibold text-white transition hover:bg-mag active:scale-[0.98]">
              Crear catálogo
            </Link>
          </div>
        </nav>
      </header>

      {/* Portada */}
      <section className="contenedor grid gap-8 pb-20 pt-8 lg:grid-cols-12 lg:items-center lg:gap-12 lg:pb-32 lg:pt-12">
        <div className="lg:col-span-6 xl:col-span-6">
          <h1 className="aparece font-display text-[clamp(2.6rem,4.8vw,5.75rem)] font-extrabold leading-[0.94]">
            Vende por mayor con un solo link
          </h1>
          <p className="aparece aparece-1 mt-8 max-w-xl text-lg leading-relaxed sm:text-xl">
            PedidoMayor es tu catálogo mayorista en línea. Tus clientes de todo el Perú ven el precio por menor y por mayor,
            arman su pedido solos y te llega completo por WhatsApp.
          </p>
          <div className="aparece aparece-2 mt-10 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Link href="/entrar" className="btn-principal h-14 px-8 text-base">Crear mi catálogo gratis</Link>
            <Link href="/textiles-ejemplo" className="inline-flex h-14 items-center justify-center rounded-full px-6 text-base font-semibold transition-colors hover:bg-niebla">
              Ver una tienda de ejemplo →
            </Link>
          </div>
          <p className="aparece aparece-3 mt-8 text-sm text-suave">Aplicación en desarrollo: gratis mientras tanto, sin tarjeta y sin descargar nada.</p>
        </div>

        <div className="aparece aparece-2 rounded-[36px] bg-mag p-4 sm:p-8 lg:col-span-6 xl:col-span-6 xl:p-10">
          <p className="mb-5 max-w-sm text-[15px] font-medium leading-snug text-white sm:text-base">
            Pruébalo: mueve la cantidad y mira cómo el precio pasa a por mayor solo.
          </p>
          <Cotizador />
        </div>
      </section>

      {/* Cómo funciona */}
      <section id="como" className="scroll-mt-20 bg-white py-24 lg:py-40">
        <div className="contenedor grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <h2 className="font-display text-4xl font-extrabold leading-[1] sm:text-5xl lg:sticky lg:top-32 xl:text-6xl">
              De tu almacén al chat de tu cliente
            </h2>
          </div>
          <ol className="grid gap-14 lg:col-span-6 lg:col-start-7 lg:gap-20">
            {PASOS.map((p) => (
              <li key={p.titulo}>
                <h3 className="font-display text-2xl font-extrabold sm:text-3xl">{p.titulo}</h3>
                <p className="mt-3 max-w-lg text-lg leading-relaxed">{p.texto}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Antes y después */}
      <section className="bg-corn py-24 lg:py-40">
        <div className="contenedor">
          <h2 className="max-w-5xl font-display text-4xl font-extrabold leading-[1] sm:text-5xl xl:text-7xl">Deja de cotizar uno por uno</h2>
          <div className="mt-14 grid gap-4 md:grid-cols-2 lg:mt-20">
            <div className="rounded-[32px] bg-ink/[0.06] p-7 sm:p-10">
              <h3 className="text-xl font-semibold">Sin PedidoMayor</h3>
              <ul className="mt-6 grid gap-4 text-lg">
                <li className="line-through decoration-ink/40">Mandar fotos y precios a cada cliente</li>
                <li className="line-through decoration-ink/40">Calcular a mano el precio por docena</li>
                <li className="line-through decoration-ink/40">Preguntar ciudad, agencia y forma de pago</li>
                <li className="line-through decoration-ink/40">Pedidos perdidos entre muchos chats</li>
              </ul>
            </div>
            <div className="rounded-[32px] bg-ink p-7 text-white sm:p-10">
              <h3 className="text-xl font-semibold text-corn">Con PedidoMayor</h3>
              <ul className="mt-6 grid gap-4 text-lg">
                <li>Un solo link con todo tu catálogo</li>
                <li>Precio por mayor calculado al instante</li>
                <li>El cliente elige ciudad, agencia y pago</li>
                <li>Cada pedido llega completo y ordenado</li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Funciones */}
      <section id="funciones" className="scroll-mt-20 py-24 lg:py-40">
        <div className="contenedor grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <h2 className="font-display text-4xl font-extrabold leading-[1] sm:text-5xl">Todo lo que necesita un mayorista</h2>
            <p className="mt-6 max-w-md text-lg leading-relaxed">Hecho para vender desde el celular, con lo que ya usas: WhatsApp, Yape y las agencias de siempre.</p>
          </div>
          <dl className="grid gap-x-12 gap-y-12 sm:grid-cols-2 lg:col-span-7 lg:col-start-6">
            {FUNCIONES.map((f) => (
              <div key={f.titulo}>
                <dt className="text-xl font-semibold">{f.titulo}</dt>
                <dd className="mt-2 text-lg leading-relaxed text-suave">{f.texto}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* Planes */}
      <section id="planes" className="scroll-mt-20 bg-ink py-24 text-white lg:py-40">
        <div className="contenedor">
          <h2 className="max-w-4xl font-display text-4xl font-extrabold leading-[1] sm:text-5xl xl:text-7xl">Gratis mientras estamos en desarrollo</h2>
          <div className="mt-14 grid gap-4 md:grid-cols-2 lg:mt-20">
            {(["gratis", "pro"] as Plan[]).map((p) => (
              <div key={p} className={`flex flex-col rounded-[32px] p-7 sm:p-10 ${p === "pro" ? "bg-mag" : "bg-white/[0.07]"}`}>
                <h3 className="font-display text-3xl font-extrabold">{PLANES[p].nombre}</h3>
                <p className={`mt-2 text-lg font-medium ${p === "pro" ? "text-corn" : "text-white/80"}`}>{PLANES[p].precio}</p>
                <ul className="mt-8 grid flex-1 gap-3 text-lg">
                  {PLANES[p].incluye.map((x) => (
                    <li key={x} className="flex gap-3">
                      <span className={`mt-2.5 h-2 w-2 shrink-0 rounded-full ${p === "pro" ? "bg-corn" : "bg-white/60"}`} aria-hidden="true" />
                      {x}
                    </li>
                  ))}
                </ul>
                <Link
                  href="/entrar"
                  className={`mt-10 inline-flex h-14 items-center justify-center rounded-full px-8 text-base font-semibold transition active:scale-[0.98] ${p === "pro" ? "bg-white text-ink hover:bg-corn" : "bg-corn text-ink hover:bg-white"}`}
                >
                  {p === "pro" ? "Crear mi catálogo y pedir Pro" : "Crear mi catálogo gratis"}
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Preguntas */}
      <section id="preguntas" className="scroll-mt-20 py-24 lg:py-40">
        <div className="contenedor grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <h2 className="font-display text-4xl font-extrabold leading-[1] sm:text-5xl">Preguntas frecuentes</h2>
            <p className="mt-6 max-w-md text-lg leading-relaxed">Estamos construyendo PedidoMayor junto a negocios mayoristas. Si algo te falta, cuéntanos.</p>
          </div>
          <div className="grid gap-2 lg:col-span-7 lg:col-start-6">
            {PREGUNTAS.map((q) => (
              <details key={q.p} className="group rounded-3xl bg-white px-6 py-5 transition-colors open:bg-white">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-lg font-semibold [&::-webkit-details-marker]:hidden">
                  {q.p}
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-niebla text-xl transition-transform duration-300 group-open:rotate-45" aria-hidden="true">+</span>
                </summary>
                <p className="mt-3 max-w-2xl pr-10 text-lg leading-relaxed text-suave">{q.r}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Cierre */}
      <footer className="bg-mag text-white">
        <div className="contenedor pb-10 pt-24 lg:pt-32">
          <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
            <h2 className="max-w-3xl font-display text-4xl font-extrabold leading-[1] sm:text-5xl xl:text-6xl">Tu próximo pedido por mayor empieza hoy</h2>
            <Link href="/entrar" className="inline-flex h-14 shrink-0 items-center justify-center self-start rounded-full bg-white px-8 text-base font-semibold text-ink transition hover:bg-corn active:scale-[0.98] lg:self-auto">
              Crear mi catálogo gratis
            </Link>
          </div>
          <p className="mt-20 select-none font-display text-[clamp(3rem,13vw,15rem)] font-extrabold leading-[0.8] lg:mt-32" aria-hidden="true">
            PedidoMayor
          </p>
          <div className="mt-10 flex flex-col gap-4 text-sm text-white/80 sm:flex-row sm:items-center sm:justify-between">
            <p>Aplicación en desarrollo para negocios mayoristas de todo el Perú.</p>
            <nav className="flex gap-6 font-medium" aria-label="Legal">
              <Link href="/terminos" className="hover:text-white">Términos de uso</Link>
              <Link href="/privacidad" className="hover:text-white">Privacidad</Link>
            </nav>
          </div>
        </div>
      </footer>
    </div>
  );
}
