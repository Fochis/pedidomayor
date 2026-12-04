import type { Metadata } from "next";
import Logo from "@/components/Logo";
import FormularioRecuperar from "./FormularioRecuperar";

export const metadata: Metadata = { title: "Recuperar contraseña · PedidoMayor" };

export default async function Recuperar({ searchParams }: { searchParams: Promise<{ vencido?: string }> }) {
  const { vencido } = await searchParams;
  return (
    <main className="flex min-h-dvh flex-col items-center bg-crema px-5 py-10">
      <Logo />
      <div className="tarjeta mt-8 w-full max-w-md space-y-4 p-6">
        <h1 className="font-display text-2xl font-extrabold">¿Olvidaste tu contraseña?</h1>
        {vencido && <p className="aviso-error">Ese enlace ya venció o se abrió en otro navegador. Pide uno nuevo aquí.</p>}
        <p className="text-suave">Escribe el correo de tu cuenta y te enviaremos un enlace para crear una contraseña nueva.</p>
        <FormularioRecuperar />
      </div>
    </main>
  );
}
