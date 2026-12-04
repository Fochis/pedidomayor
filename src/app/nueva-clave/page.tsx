import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Logo from "@/components/Logo";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import NuevaClaveFormulario from "./NuevaClaveFormulario";

export const metadata: Metadata = { title: "Contraseña nueva · PedidoMayor" };

export default async function NuevaClave() {
  const supabase = await crearClienteServidor();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/recuperar?vencido=1");
  // Fase 30: con verificación en dos pasos, el enlace del correo no basta: también pide el código
  const { data: aalOk } = await supabase.rpc("pm_aal_ok");
  if (aalOk === false) redirect("/entrar/verificar?siguiente=/nueva-clave");

  return (
    <main className="flex min-h-dvh flex-col items-center bg-crema px-5 py-10">
      <Logo />
      <div className="tarjeta mt-8 w-full max-w-md space-y-4 p-6">
        <h1 className="font-display text-2xl font-extrabold">Crea tu contraseña nueva</h1>
        <p className="text-suave">Para la cuenta <b>{data.user.email}</b>.</p>
        <NuevaClaveFormulario />
      </div>
    </main>
  );
}
