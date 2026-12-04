"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ICONOS: Record<string, React.ReactNode> = {
  resumen: <><path d="M4 20V10" /><path d="M10 20V4" /><path d="M16 20v-7" /><path d="M22 20H2" /></>,
  pedidos: <><path d="M9 4h6a1 1 0 0 1 1 1v1H8V5a1 1 0 0 1 1-1z" /><path d="M8 6H6a1 1 0 0 0-1 1v13a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V7a1 1 0 0 0-1-1h-2" /><path d="M9 12h6M9 16h4" /></>,
  clientes: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c1-3.5 3.5-5.5 6.5-5.5s5.5 2 6.5 5.5" /><path d="M16 4.5a3.5 3.5 0 0 1 0 7" /><path d="M18 14.8c2 .7 3.2 2.5 3.8 5.2" /></>,
  productos: <><path d="M21 8 12 3 3 8v8l9 5 9-5z" /><path d="m3 8 9 5 9-5" /><path d="M12 13v8" /></>,
  diseno: <><path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.8-.9 1.8-1.9 0-.5-.2-.9-.5-1.2-.3-.4-.5-.8-.5-1.3 0-1 .8-1.8 1.8-1.8H17a4 4 0 0 0 4-4c0-4.3-4-7.8-9-7.8z" /><circle cx="7.5" cy="11" r="1.2" /><circle cx="10.5" cy="7" r="1.2" /><circle cx="15" cy="7.5" r="1.2" /></>,
  perfil: <><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></>,
  equipo: <><circle cx="8" cy="9" r="3" /><circle cx="16" cy="9" r="3" /><path d="M2.5 19c.8-3 3-4.5 5.5-4.5s4.7 1.5 5.5 4.5" /><path d="M13.5 15.2c.8-.5 1.6-.7 2.5-.7 2.5 0 4.7 1.5 5.5 4.5" /></>,
  catalogo: <><path d="M14 4h6v6" /><path d="M20 4 11 13" /><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" /></>,
};

export function Icono({ nombre, className = "h-5 w-5" }: { nombre: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {ICONOS[nombre]}
    </svg>
  );
}

type Rol = "dueno" | "ayudante";
type Seccion = { href: string; texto: string; icono: string; soloDueno?: boolean; soloMenu?: boolean };

const SECCIONES: Seccion[] = [
  { href: "/panel", texto: "Resumen", icono: "resumen" },
  { href: "/panel/pedidos", texto: "Pedidos", icono: "pedidos" },
  { href: "/panel/clientes", texto: "Clientes", icono: "clientes" },
  { href: "/panel/productos", texto: "Productos", icono: "productos" },
  { href: "/panel/diseno", texto: "Diseño", icono: "diseno", soloDueno: true },
  { href: "/panel/equipo", texto: "Equipo", icono: "equipo", soloDueno: true, soloMenu: true }, // en celular: desde Perfil
  { href: "/panel/perfil", texto: "Perfil", icono: "perfil" },
];

const seccionesDe = (rol: Rol, barra = false) =>
  SECCIONES.filter((s) => (rol === "dueno" || !s.soloDueno) && (!barra || !s.soloMenu)).map((s) =>
    rol === "ayudante" && s.icono === "perfil" ? { ...s, texto: barra ? "Cuenta" : "Mi cuenta" } : s,
  );

function activo(ruta: string, href: string) {
  return href === "/panel" ? ruta === "/panel" : ruta.startsWith(href);
}

// Menú lateral (computadora)
export function MenuLateral({ nuevos, slug, rol = "dueno" }: { nuevos: number; slug: string; rol?: Rol }) {
  const ruta = usePathname();
  return (
    <nav className="space-y-1" aria-label="Secciones del panel">
      {seccionesDe(rol).map((s) => {
        const on = activo(ruta, s.href);
        return (
          <Link
            key={s.href}
            href={s.href}
            aria-current={on ? "page" : undefined}
            className={`flex h-11 items-center gap-3 rounded-xl px-3 font-semibold transition ${on ? "bg-white text-mag shadow-sm" : "text-white/80 hover:bg-white/10 hover:text-white"}`}
          >
            <Icono nombre={s.icono} />
            <span className="flex-1">{s.texto}</span>
            {s.icono === "pedidos" && nuevos > 0 && (
              <span className="grid h-6 min-w-6 place-items-center rounded-full bg-corn px-1.5 text-xs font-bold text-ink">{nuevos}</span>
            )}
          </Link>
        );
      })}
      <a href={`/${slug}`} target="_blank" rel="noreferrer" className="mt-4 flex h-11 items-center gap-3 rounded-xl px-3 font-semibold text-white/80 hover:bg-white/10 hover:text-white">
        <Icono nombre="catalogo" />
        Ver mi catálogo
      </a>
    </nav>
  );
}

// Barra inferior (celular)
export function BarraInferior({ nuevos, rol = "dueno" }: { nuevos: number; rol?: Rol }) {
  const secciones = seccionesDe(rol, true);
  const ruta = usePathname();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-linea bg-white pb-[env(safe-area-inset-bottom)] lg:hidden" aria-label="Secciones del panel">
      <ul className={`grid ${secciones.length === 6 ? "grid-cols-6" : "grid-cols-5"}`}>
        {secciones.map((s) => {
          const on = activo(ruta, s.href);
          return (
            <li key={s.href}>
              <Link href={s.href} aria-current={on ? "page" : undefined} className={`relative flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-semibold ${on ? "text-mag" : "text-suave"}`}>
                {on && <span className="absolute inset-x-3 top-0 h-1 rounded-b-full bg-mag" />}
                <span className="relative">
                  <Icono nombre={s.icono} className="h-6 w-6" />
                  {s.icono === "pedidos" && nuevos > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 grid h-5 min-w-5 place-items-center rounded-full bg-mag px-1 text-[10px] font-bold text-white">{nuevos}</span>
                  )}
                </span>
                {s.texto}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
