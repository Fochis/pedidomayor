import Link from "next/link";
import Logo from "@/components/Logo";
import CierreInactividad from "@/components/CierreInactividad";

export default function CabeceraAdmin() {
  return (
    <header className="bg-ink text-white">
      <CierreInactividad />
      <div className="contenedor flex h-16 items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Logo claro href="/admin" />
          <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-semibold">Administración</span>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/panel" className="rounded-lg border border-white/30 px-3 py-2 text-sm font-semibold hover:bg-white/10">Mi panel</Link>
          <form action="/salir" method="post">
            <button className="rounded-lg border border-white/30 px-3 py-2 text-sm font-semibold hover:bg-white/10">Salir</button>
          </form>
        </div>
      </div>
    </header>
  );
}
