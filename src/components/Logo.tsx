import Link from "next/link";

// Ícono + nombre de la marca. `claro` para fondos de color.
export default function Logo({ claro = false, href = "/" }: { claro?: boolean; href?: string }) {
  return (
    <Link href={href} className="inline-flex items-center gap-2 font-display text-xl font-extrabold">
      <span className={`grid h-9 w-9 place-items-center rounded-xl ${claro ? "bg-white text-mag" : "bg-mag text-white"}`} aria-hidden="true">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 7h12l-1.2 11.2a2 2 0 0 1-2 1.8H9.2a2 2 0 0 1-2-1.8z" />
          <path d="M9 7V6a3 3 0 0 1 6 0v1" />
          <path d="M10 13l2 2 3-4" />
        </svg>
      </span>
      <span className={claro ? "text-white" : "text-ink"}>
        Pedido<span className={claro ? "text-corn" : "text-mag"}>Mayor</span>
      </span>
    </Link>
  );
}
