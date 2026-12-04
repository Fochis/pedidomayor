import Link from "next/link";
import Logo from "./Logo";
import { ACTUALIZADO } from "@/lib/legal";

// Estructura común de Términos y Privacidad
export default function PaginaLegal({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-crema">
      <header className="border-b border-linea bg-white">
        <div className="contenedor flex h-16 items-center justify-between">
          <Logo />
          <Link href="/" className="text-sm font-semibold text-mag">← Volver al inicio</Link>
        </div>
      </header>
      <main className="contenedor py-10">
        <article className="mx-auto max-w-3xl rounded-3xl bg-white p-6 shadow-sm sm:p-10 [&_h2]:mt-8 [&_h2]:font-display [&_h2]:text-xl [&_h2]:font-extrabold [&_li]:mt-1.5 [&_p]:mt-3 [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:pl-6 leading-relaxed">
          <p className="!mt-0 text-sm font-semibold text-suave">Última actualización: {ACTUALIZADO}</p>
          <h1 className="mt-1 font-display text-3xl font-extrabold">{titulo}</h1>
          {children}
          <hr className="mt-10 border-linea" />
          <p className="text-sm text-suave">
            Ver también: <Link className="font-semibold text-mag" href="/terminos">Términos de uso</Link> ·{" "}
            <Link className="font-semibold text-mag" href="/privacidad">Política de privacidad</Link>
          </p>
        </article>
      </main>
    </div>
  );
}
