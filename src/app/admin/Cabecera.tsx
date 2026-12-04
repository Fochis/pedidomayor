import Link from "next/link";
import Logo from "@/components/Logo";
import CierreInactividad from "@/components/CierreInactividad";

export type SeccionAdmin = "tiendas" | "cobros" | "historial" | "errores" | "seguridad";

const SECCIONES: { valor: SeccionAdmin; texto: string; href: string }[] = [
  { valor: "tiendas", texto: "Tiendas", href: "/admin" },
  { valor: "cobros", texto: "Cobros", href: "/admin/cobros" },
  { valor: "historial", texto: "Historial", href: "/admin/historial" },
  { valor: "errores", texto: "Errores", href: "/admin/errores" },
  { valor: "seguridad", texto: "Seguridad", href: "/admin/seguridad" },
];

export default function CabeceraAdmin({ activo = "tiendas" }: { activo?: SeccionAdmin }) {
  return (
    <header className="bg-ink text-white">
      <CierreInactividad />
      <div className="contenedor flex h-16 items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Logo claro href="/admin" />
          <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-semibold">Administración</span>
        </div>
        <form action="/salir" method="post">
          <button className="rounded-lg border border-white/30 px-3 py-2 text-sm font-semibold hover:bg-white/10">Salir</button>
        </form>
      </div>
      <nav className="contenedor flex gap-1 overflow-x-auto pb-2" aria-label="Secciones de administración">
        {SECCIONES.map((s) => (
          <Link
            key={s.valor}
            href={s.href}
            aria-current={activo === s.valor ? "page" : undefined}
            className={`shrink-0 rounded-lg px-3 py-1.5 text-sm font-semibold ${activo === s.valor ? "bg-white text-ink" : "text-white/80 hover:bg-white/10"}`}
          >
            {s.texto}
          </Link>
        ))}
      </nav>
    </header>
  );
}
