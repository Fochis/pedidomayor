import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import CabeceraAdmin from "../Cabecera";
import ListaErrores, { type ErrorApp } from "./ListaErrores";

export const metadata: Metadata = { title: "Errores · Administración · PedidoMayor", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// Errores que la app guardó (navegador y servidor). Solo para administradores.
export default async function PaginaErrores() {
  const supabase = await crearClienteServidor();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/entrar?siguiente=/admin/errores");
  const { data: esAdmin } = await supabase.rpc("pm_es_admin");
  if (esAdmin !== true) notFound();

  const { data, error } = await supabase.rpc("admin_errores");

  return (
    <main className="min-h-dvh bg-crema pb-16">
      <CabeceraAdmin activo="errores" />
      <div className="contenedor space-y-6 py-6 lg:py-10">
        <div>
          <Link href="/admin" className="text-sm font-semibold text-mag">← Tiendas</Link>
          <h1 className="font-display text-2xl font-extrabold sm:text-3xl">Errores de la aplicación</h1>
          <p className="mt-1 max-w-2xl text-sm text-suave">
            Lo que falló en el celular o la computadora de alguien, o en el servidor. Si un error se repite, solo sube el número de veces.
            No se guardan correos, DNI ni celulares, y se borran solos a los 30 días.
          </p>
        </div>
        {error ? (
          <p className="tarjeta text-center text-suave">No se pudieron cargar los errores. Recarga la página.</p>
        ) : (
          <ListaErrores errores={(data as ErrorApp[] | null) ?? []} />
        )}
      </div>
    </main>
  );
}
