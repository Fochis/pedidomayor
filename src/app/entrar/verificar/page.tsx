import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Logo from "@/components/Logo";
import { destinoSeguro } from "@/lib/texto";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { CORREO_CONTACTO } from "@/lib/legal";
import FormularioVerificar from "./FormularioVerificar";

export const metadata: Metadata = { title: "Código de verificación · PedidoMayor", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ siguiente?: string }> };

// Segundo paso al entrar (fase 30): el código de 6 números de la app del celular
export default async function Verificar({ searchParams }: Props) {
  const { siguiente } = await searchParams;
  const destino = destinoSeguro(siguiente);
  const supabase = await crearClienteServidor();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect(`/entrar?siguiente=${destino}`);
  const { data: aalOk } = await supabase.rpc("pm_aal_ok");
  if (aalOk !== false) redirect(destino);

  return (
    <main className="flex min-h-dvh flex-col items-center bg-crema px-5 py-10">
      <Logo />
      <div className="tarjeta mt-8 w-full max-w-md space-y-4 p-6">
        <h1 className="font-display text-2xl font-extrabold">Escribe tu código</h1>
        <p className="text-suave">
          Tu cuenta <b>{data.user.email}</b> usa verificación en dos pasos. Abre tu app de códigos
          (Google Authenticator, Microsoft Authenticator o Authy) y escribe los 6 números de PedidoMayor.
        </p>
        <FormularioVerificar destino={destino} />
        <div className="flex items-center justify-between border-t border-linea pt-4 text-sm">
          <form action="/salir" method="post">
            <button className="font-semibold text-suave hover:text-ink">Salir</button>
          </form>
          <a href={`mailto:${CORREO_CONTACTO}?subject=${encodeURIComponent("Perdí mi celular (verificación en dos pasos)")}`} className="font-semibold text-mag">
            ¿Perdiste tu celular?
          </a>
        </div>
      </div>
    </main>
  );
}
