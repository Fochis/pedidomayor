import type { Metadata } from "next";
import { exigirAdmin } from "@/lib/admin";
import CabeceraAdmin from "../Cabecera";
import ActivarAdmin from "./ActivarAdmin";

export const metadata: Metadata = { title: "Seguridad · Administración · PedidoMayor", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// Fase 30: la cuenta de administración debe tener la verificación en dos pasos
export default async function SeguridadAdmin() {
  const { estado } = await exigirAdmin("/admin/seguridad", { permitirSinMfa: true });
  const falta = estado === "sin_mfa";
  return (
    <main className="min-h-dvh bg-crema pb-16">
      <CabeceraAdmin activo="seguridad" />
      <div className="contenedor max-w-xl space-y-6 py-6 lg:py-10">
        <div>
          <h1 className="font-display text-2xl font-extrabold">Verificación en dos pasos</h1>
          <p className="text-suave">
            {falta
              ? "Para usar la administración primero activa la verificación en dos pasos. Es obligatoria en esta cuenta."
              : "Tu cuenta de administración está protegida con contraseña y código."}
          </p>
        </div>
        <section className="tarjeta p-5">
          <ActivarAdmin />
        </section>
      </div>
    </main>
  );
}
