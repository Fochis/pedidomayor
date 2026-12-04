import Link from "next/link";
import Logo from "@/components/Logo";
import type { FilaTienda } from "@/lib/db";
import { CORREO_CONTACTO } from "@/lib/legal";
import { PLANES, planDe } from "@/lib/planes";
import type { Rol } from "@/lib/miTienda";
import { BarraInferior, Icono, MenuLateral } from "./NavPanel";

type Props = { tienda: FilaTienda; correo: string; nuevos: number; esAdmin?: boolean; rol?: Rol; children: React.ReactNode };

// Estructura del panel: menú lateral (computadora) y barra inferior (celular)
export default function MarcoPanel({ tienda, correo, nuevos, esAdmin = false, rol = "dueno", children }: Props) {
  const inicial = (tienda.nombre.trim()[0] ?? "T").toUpperCase();
  return (
    <div className="min-h-dvh bg-crema lg:grid lg:grid-cols-[272px_minmax(0,1fr)]">
      {/* Menú lateral */}
      <aside className="hidden bg-gradient-to-b from-mag to-mag-oscuro text-white lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:p-5">
        <Logo claro href="/panel" />
        <div className="mt-8 flex items-center gap-3 rounded-2xl bg-white/10 p-3">
          {tienda.logo_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={tienda.logo_url} alt="" className="h-11 w-11 rounded-xl bg-white object-cover" />
          ) : (
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-corn font-display text-lg font-extrabold text-ink">{inicial}</span>
          )}
          <div className="min-w-0">
            <p className="truncate font-semibold">{tienda.nombre}</p>
            <p className="truncate text-xs text-white/70">/{tienda.slug}</p>
          </div>
        </div>
        {rol === "dueno" ? (
          <Link href="/panel/plan" className="mt-2 flex h-9 items-center justify-between rounded-xl px-3 text-sm text-white/80 hover:bg-white/10 hover:text-white">
            <span>Plan <b className="text-white">{PLANES[planDe(tienda)].nombre}</b></span>
            <span aria-hidden="true">→</span>
          </Link>
        ) : (
          <p className="mt-2 px-3 text-sm text-white/80">Eres <b className="text-white">ayudante</b> de esta tienda</p>
        )}
        <div className="mt-6 flex-1">
          <MenuLateral nuevos={nuevos} slug={tienda.slug} rol={rol} />
        </div>
        <div className="border-t border-white/15 pt-4">
          {esAdmin && (
            <Link href="/admin" className="mb-3 flex h-10 items-center justify-center rounded-xl bg-white/15 text-sm font-semibold hover:bg-white/25">
              Administración
            </Link>
          )}
          <p className="truncate text-xs text-white/70">{correo}</p>
          <form action="/salir" method="post" className="mt-2">
            <button className="h-10 w-full rounded-xl border border-white/25 text-sm font-semibold hover:bg-white/10">Cerrar sesión</button>
          </form>
        </div>
      </aside>

      {/* Cabecera en celular */}
      <header className="sticky top-0 z-20 bg-mag text-white lg:hidden">
        <div className="flex h-14 items-center justify-between px-4">
          <Logo claro href="/panel" />
          <a href={`/${tienda.slug}`} target="_blank" rel="noreferrer" className="flex h-9 items-center gap-1.5 rounded-lg bg-white/15 px-3 text-sm font-semibold">
            <Icono nombre="catalogo" className="h-4 w-4" />
            Catálogo
          </a>
        </div>
      </header>

      <main className="min-w-0 pb-24 lg:pb-10">
        {tienda.pausada && (
          <div className="contenedor pt-4">
            <div role="alert" className="rounded-2xl border border-mag/40 bg-[#fdf2f5] p-4 text-sm">
              <p className="font-semibold text-mag">⏸️ Tu tienda está pausada</p>
              <p className="mt-1">
                Tu catálogo no se muestra y no puedes recibir pedidos nuevos.
                {tienda.pausada_motivo ? <> Motivo: <b>{tienda.pausada_motivo}</b>.</> : null} Tus productos y pedidos siguen guardados.
              </p>
              {CORREO_CONTACTO && (
                <p className="mt-1">
                  Si crees que es un error, escríbenos a <a className="font-semibold text-mag underline" href={`mailto:${CORREO_CONTACTO}`}>{CORREO_CONTACTO}</a>.
                </p>
              )}
            </div>
          </div>
        )}
        {esAdmin && (
          <div className="contenedor pt-3 lg:hidden">
            <Link href="/admin" className="text-sm font-semibold text-mag">Ir a Administración →</Link>
          </div>
        )}
        {children}
      </main>
      <BarraInferior nuevos={nuevos} rol={rol} />
    </div>
  );
}
