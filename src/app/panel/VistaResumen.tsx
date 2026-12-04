import Link from "next/link";
import InstalarApp from "@/components/InstalarApp";
import { ES_VENTA, type FilaPedido, type FilaProducto, type FilaTienda } from "@/lib/db";
import { diaClave, hace, numero, solesCorto } from "@/lib/formato";
import { nombreVariante } from "@/lib/pedido";
import { EtiquetaEstado, EtiquetaStock, nivelStock } from "./etiquetas";
import TarjetaLink from "./TarjetaLink";

const DIAS = 30;
const DIA_MS = 86_400_000;
export const DESDE_DIAS = 2 * DIAS;

type Props = { tienda: FilaTienda; pedidos: FilaPedido[]; productos: FilaProducto[]; miNombre: string };

export default function VistaResumen({ tienda, pedidos, productos, miNombre }: Props) {
  const corte = Date.now() - DIAS * DIA_MS;
  const actuales = pedidos.filter((p) => new Date(p.creado).getTime() >= corte);
  const anteriores = pedidos.filter((p) => new Date(p.creado).getTime() < corte);
  const ventas = actuales.filter((p) => ES_VENTA(p.estado));
  const ventasAntes = anteriores.filter((p) => ES_VENTA(p.estado));
  const total = ventas.reduce((s, p) => s + Number(p.total), 0);
  const totalAntes = ventasAntes.reduce((s, p) => s + Number(p.total), 0);
  const cambio = totalAntes > 0 ? Math.round(((total - totalAntes) / totalAntes) * 100) : null;
  const unidades = ventas.reduce((s, p) => s + p.unidades, 0);
  const ticket = ventas.length ? total / ventas.length : 0;
  const nuevos = pedidos.filter((p) => p.estado === "nuevo");
  const porCobrar = nuevos.reduce((s, p) => s + Number(p.total), 0);
  const porEnviar = pedidos.filter((p) => p.estado === "pagado").length;

  // Ventas por día (últimos 30 días)
  const porDia = new Map<string, number>();
  for (let i = DIAS - 1; i >= 0; i--) porDia.set(diaClave(new Date(Date.now() - i * DIA_MS)), 0);
  for (const p of ventas) {
    const k = diaClave(p.creado);
    if (porDia.has(k)) porDia.set(k, porDia.get(k)! + Number(p.total));
  }
  const serie = Array.from(porDia, ([dia, monto]) => ({ dia, monto }));
  const maximo = Math.max(...serie.map((d) => d.monto), 1);
  const escala = Math.ceil(maximo / 100) * 100;

  // Productos más vendidos y ciudades
  const masVendidos = new Map<string, { nombre: string; unidades: number; monto: number }>();
  const ciudades = new Map<string, number>();
  for (const p of ventas) {
    ciudades.set(p.ciudad, (ciudades.get(p.ciudad) ?? 0) + 1);
    for (const it of p.items) {
      const a = masVendidos.get(it.producto_id) ?? { nombre: it.nombre, unidades: 0, monto: 0 };
      a.unidades += it.cantidad;
      a.monto += Number(it.subtotal);
      masVendidos.set(it.producto_id, a);
    }
  }
  const top = [...masVendidos.values()].sort((a, b) => b.unidades - a.unidades).slice(0, 5);
  const topCiudades = [...ciudades].sort((a, b) => b[1] - a[1]).slice(0, 5);

  // Almacén
  const conStock = productos.filter((p) => p.stock !== null);
  const enAlmacen = conStock.reduce((s, p) => s + p.stock!, 0);
  const valor = conStock.reduce((s, p) => s + p.stock! * Number(p.precio_mayor), 0);
  const alertas = productos
    .filter((p) => p.activo && (nivelStock(p) === "agotado" || nivelStock(p) === "bajo"))
    .sort((a, b) => a.stock! - b.stock!);
  // Tallas o colores agotados en productos que todavía tienen stock (el total no lo muestra)
  const tallasAgotadas = productos
    .filter((p) => p.activo && nivelStock(p) !== "agotado")
    .flatMap((p) => (p.variantes ?? []).filter((v) => v.stock === 0).map((v) => ({ id: v.id, texto: `${p.nombre} · ${nombreVariante(v)}` })));

  const nombre = miNombre.trim().split(" ")[0];
  const fmtDia = (k: string) => new Date(`${k}T12:00:00`).toLocaleDateString("es-PE", { day: "numeric", month: "short" });

  return (
    <div className="contenedor space-y-6 py-6 lg:py-10">
      <InstalarApp variante="tarjeta" nombre="PedidoMayor" claveOcultar="pedidomayor:ocultar-instalar" />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-suave">{new Date().toLocaleDateString("es-PE", { timeZone: "America/Lima", weekday: "long", day: "numeric", month: "long" })}</p>
          <h1 className="font-display text-2xl font-extrabold sm:text-3xl">¡Hola{nombre ? `, ${nombre}` : ""}! 👋</h1>
          <p className="text-suave">Así va {tienda.nombre} en los últimos {DIAS} días.</p>
        </div>
        {nuevos.length > 0 && (
          <Link href="/panel/pedidos" className="flex items-center gap-2 rounded-xl bg-corn px-4 py-3 font-semibold text-ink shadow-sm">
            <span className="grid h-7 min-w-7 place-items-center rounded-full bg-ink px-2 text-sm text-white">{nuevos.length}</span>
            {nuevos.length === 1 ? "pedido nuevo por atender" : "pedidos nuevos por atender"} →
          </Link>
        )}
      </div>

      {/* Indicadores */}
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
        <div className="tarjeta col-span-2 bg-gradient-to-br from-mag to-mag-oscuro text-white sm:col-span-3 xl:col-span-1">
          <dt className="text-sm font-semibold text-white/80">Ventas confirmadas</dt>
          <dd className="mt-1 font-display text-3xl font-extrabold sm:text-4xl">{solesCorto(Math.round(total))}</dd>
          <dd className="mt-1 text-sm text-white/80">
            {cambio === null ? `${ventas.length} pedidos pagados` : (
              <>
                <b className={cambio >= 0 ? "text-corn" : "text-white"}>{cambio >= 0 ? "▲" : "▼"} {Math.abs(cambio)}%</b> vs. los 30 días anteriores
              </>
            )}
          </dd>
        </div>
        <Indicador titulo="Pedidos por atender" valor={numero(nuevos.length)} detalle={nuevos.length ? `${solesCorto(Math.round(porCobrar))} por cobrar` : "Todo al día ✅"} />
        <Indicador titulo="Ticket promedio" valor={solesCorto(Math.round(ticket))} detalle={`${ventas.length} pedidos pagados`} />
        <Indicador className="col-span-2 sm:col-span-1" titulo="Unidades vendidas" valor={numero(unidades)} detalle={porEnviar ? `${porEnviar} pedidos por enviar` : "nada pendiente de envío"} />
      </dl>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0 space-y-6">
          {/* Gráfico */}
          <section className="tarjeta">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display text-lg font-extrabold">Ventas por día</h2>
              <p className="text-sm text-suave">Pedidos pagados, enviados o entregados</p>
            </div>
            <div className="mt-4 grid grid-cols-[auto_1fr] gap-x-2">
              <div className="flex h-48 flex-col justify-between text-right text-[11px] text-suave sm:h-56" aria-hidden="true">
                <span>{solesCorto(escala)}</span>
                <span>{solesCorto(escala / 2)}</span>
                <span>S/ 0</span>
              </div>
              <div className="relative h-48 sm:h-56">
                <div className="absolute inset-0 flex flex-col justify-between" aria-hidden="true">
                  <span className="border-t border-dashed border-linea" />
                  <span className="border-t border-dashed border-linea" />
                  <span className="border-t border-linea" />
                </div>
                <ol className="relative flex h-full items-end gap-[3px]" aria-label="Ventas de cada día">
                  {serie.map((d) => (
                    <li key={d.dia} className="group relative flex h-full flex-1 items-end" aria-label={`${fmtDia(d.dia)}: ${solesCorto(d.monto)}`}>
                      <span
                        className="w-full rounded-t-[4px] bg-mag/85 transition group-hover:bg-mag"
                        style={{ height: d.monto ? `max(${(d.monto / escala) * 100}%, 3px)` : 0 }}
                      />
                      <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 whitespace-nowrap rounded-lg bg-ink px-2 py-1 text-xs font-semibold text-white group-hover:block">
                        {fmtDia(d.dia)} · {solesCorto(d.monto)}
                      </span>
                    </li>
                  ))}
                </ol>
              </div>
              <span />
              <div className="mt-1 flex justify-between text-[11px] text-suave" aria-hidden="true">
                <span>{fmtDia(serie[0].dia)}</span>
                <span>{fmtDia(serie[Math.floor(serie.length / 2)].dia)}</span>
                <span>Hoy</span>
              </div>
            </div>
          </section>

          <div className="grid gap-6 lg:grid-cols-2">
            <section className="tarjeta">
              <h2 className="font-display text-lg font-extrabold">Lo más vendido</h2>
              {top.length === 0 ? <Vacio texto="Cuando confirmes pedidos verás aquí tus productos estrella." /> : (
                <ol className="mt-3 space-y-3">
                  {top.map((t, i) => (
                    <li key={t.nombre}>
                      <div className="flex justify-between gap-3 text-sm">
                        <span className="min-w-0 truncate"><b className="text-suave">{i + 1}.</b> {t.nombre}</span>
                        <span className="whitespace-nowrap font-semibold">{numero(t.unidades)} und.</span>
                      </div>
                      <div className="mt-1 h-2 rounded-full bg-crema">
                        <div className="h-2 rounded-full bg-mag" style={{ width: `${(t.unidades / top[0].unidades) * 100}%` }} />
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </section>
            <section className="tarjeta">
              <h2 className="font-display text-lg font-extrabold">¿De dónde te compran?</h2>
              {topCiudades.length === 0 ? <Vacio texto="Aquí verás las ciudades de tus clientes." /> : (
                <ol className="mt-3 space-y-3">
                  {topCiudades.map(([ciudad, n]) => (
                    <li key={ciudad}>
                      <div className="flex justify-between gap-3 text-sm">
                        <span>{ciudad}</span>
                        <span className="font-semibold">{n} {n === 1 ? "pedido" : "pedidos"}</span>
                      </div>
                      <div className="mt-1 h-2 rounded-full bg-crema">
                        <div className="h-2 rounded-full bg-corn" style={{ width: `${(n / topCiudades[0][1]) * 100}%` }} />
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </div>

          <section className="tarjeta">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-extrabold">Últimos pedidos</h2>
              <Link href="/panel/pedidos" className="text-sm font-semibold text-mag">Ver todos →</Link>
            </div>
            {pedidos.length === 0 ? <Vacio texto="Todavía no llegan pedidos. Comparte tu link para recibir el primero." /> : (
              <ul className="mt-2 divide-y divide-linea">
                {pedidos.slice(0, 6).map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{p.cliente_nombre}</p>
                      <p className="text-xs text-suave">#{p.codigo} · {p.ciudad} · {hace(p.creado)}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      <EtiquetaEstado estado={p.estado} />
                      <span className="w-20 text-right font-semibold">{solesCorto(Number(p.total))}</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside className="space-y-6">
          <TarjetaLink slug={tienda.slug} />

          <section className="tarjeta">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-extrabold">Almacén</h2>
              <Link href="/panel/productos" className="text-sm font-semibold text-mag">Gestionar →</Link>
            </div>
            <dl className="mt-3 grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-crema p-3">
                <dt className="text-xs font-semibold text-suave">Unidades</dt>
                <dd className="font-display text-2xl font-extrabold">{numero(enAlmacen)}</dd>
              </div>
              <div className="rounded-xl bg-crema p-3">
                <dt className="text-xs font-semibold text-suave">Valor (por mayor)</dt>
                <dd className="font-display text-2xl font-extrabold">{solesCorto(Math.round(valor))}</dd>
              </div>
            </dl>
            <h3 className="mt-4 text-sm font-bold">
              {alertas.length + tallasAgotadas.length ? `Para reponer (${alertas.length + tallasAgotadas.length})` : "Stock en orden"}
            </h3>
            {alertas.length + tallasAgotadas.length === 0 ? (
              <p className="mt-1 text-sm text-suave">{conStock.length ? "Ningún producto está por agotarse. ✅" : "Agrega las unidades de cada producto para ver alertas de stock."}</p>
            ) : (
              <ul className="mt-2 space-y-2">
                {alertas.slice(0, 8).map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-3 text-sm">
                    <span className="min-w-0 truncate">{p.nombre}</span>
                    <EtiquetaStock p={p} />
                  </li>
                ))}
                {tallasAgotadas.slice(0, Math.max(0, 8 - alertas.length)).map((v) => (
                  <li key={v.id} className="flex items-center justify-between gap-3 text-sm">
                    <span className="min-w-0 truncate">{v.texto}</span>
                    <span className="whitespace-nowrap rounded-full bg-mag px-2 py-0.5 text-xs font-bold text-white">Talla agotada</span>
                  </li>
                ))}
                {alertas.length + tallasAgotadas.length > 8 && (
                  <li className="text-xs text-suave">y {alertas.length + tallasAgotadas.length - 8} más en <Link href="/panel/productos" className="font-semibold text-mag">Productos</Link></li>
                )}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}

function Indicador({ titulo, valor, detalle, className = "" }: { titulo: string; valor: string; detalle: string; className?: string }) {
  return (
    <div className={`tarjeta ${className}`}>
      <dt className="text-sm font-semibold text-suave">{titulo}</dt>
      <dd className="mt-1 font-display text-2xl font-extrabold sm:text-3xl">{valor}</dd>
      <dd className="mt-1 text-sm text-suave">{detalle}</dd>
    </div>
  );
}

function Vacio({ texto }: { texto: string }) {
  return <p className="mt-2 text-sm text-suave">{texto}</p>;
}
