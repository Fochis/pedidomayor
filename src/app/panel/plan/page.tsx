import { exigirTienda } from "@/lib/miTienda";
import { PLANES, planDe, type Plan } from "@/lib/planes";
import { numero } from "@/lib/formato";
import { CORREO_CONTACTO } from "@/lib/legal";
import PedirPro from "./PedirPro";

export const metadata = { title: "Mi plan · PedidoMayor" };

const fecha = (iso: string) => new Date(iso).toLocaleDateString("es-PE", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Lima" });

export default async function PaginaPlan() {
  const { supabase, tienda } = await exigirTienda();
  const { count } = await supabase.from("productos").select("id", { count: "exact", head: true }).eq("tienda_id", tienda.id);
  const productos = count ?? 0;
  const plan = planDe(tienda);
  const limite = PLANES[plan].productos;
  const vencio = tienda.plan === "pro" && plan === "gratis";

  return (
    <div className="contenedor space-y-6 py-6 lg:py-10">
      <div>
        <p className="text-sm font-semibold text-suave">Cuenta</p>
        <h1 className="font-display text-2xl font-extrabold sm:text-3xl">Mi plan</h1>
      </div>

      <section className="tarjeta space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-display text-xl font-extrabold">
            Plan {PLANES[plan].nombre} {plan === "pro" && <span aria-hidden="true">⭐</span>}
          </p>
          {plan === "pro" && (
            <p className="text-sm text-suave">{tienda.plan_hasta ? `Vigente hasta el ${fecha(tienda.plan_hasta)}` : "Sin fecha de fin"}</p>
          )}
        </div>
        {vencio && tienda.plan_hasta && <p className="text-sm text-mag">Tu plan Pro terminó el {fecha(tienda.plan_hasta)}. Volviste al plan Gratis; no se borró nada.</p>}
        <div>
          <div className="flex justify-between text-sm">
            <span>Productos</span>
            <span className="font-semibold">{numero(productos)} de {numero(limite)}</span>
          </div>
          <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-crema" role="progressbar" aria-valuemin={0} aria-valuemax={limite} aria-valuenow={productos} aria-label="Productos usados">
            <div className={`h-full rounded-full ${productos >= limite ? "bg-mag" : "bg-verde"}`} style={{ width: `${Math.min(100, (productos / limite) * 100)}%` }} />
          </div>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        {(["gratis", "pro"] as Plan[]).map((p) => {
          const actual = p === plan;
          return (
            <div key={p} className={`tarjeta flex flex-col ${p === "pro" ? "ring-2 ring-mag" : ""}`}>
              <div className="flex items-center justify-between gap-2">
                <p className="font-display text-xl font-extrabold">{PLANES[p].nombre}</p>
                {actual && <span className="rounded-full bg-verde-claro px-2.5 py-0.5 text-xs font-semibold text-verde">Tu plan</span>}
              </div>
              <p className="mt-1 text-sm font-semibold text-mag">{PLANES[p].precio}</p>
              <ul className="mt-3 flex-1 space-y-1.5 text-sm">
                {PLANES[p].incluye.map((x) => <li key={x}>✓ {x}</li>)}
              </ul>
              {p === "pro" && plan === "gratis" && (
                <div className="mt-4">
                  <PedirPro solicitado={tienda.plan_solicitado ?? null} />
                </div>
              )}
            </div>
          );
        })}
      </section>

      <p className="text-sm text-suave">
        PedidoMayor es una aplicación en desarrollo: por ahora no cobramos nada y te avisaremos con tiempo antes de cualquier cambio.
        {CORREO_CONTACTO && <> ¿Dudas? Escríbenos a <a className="font-semibold text-mag" href={`mailto:${CORREO_CONTACTO}`}>{CORREO_CONTACTO}</a>.</>}
      </p>
    </div>
  );
}
