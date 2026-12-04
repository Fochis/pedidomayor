import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Logo from "@/components/Logo";
import FormularioEntrar from "./FormularioEntrar";
import { destinoSeguro } from "@/lib/texto";
import { crearClienteServidor } from "@/lib/supabase/servidor";

export const metadata: Metadata = { title: "Entrar · PedidoMayor" };

type Props = { searchParams: Promise<{ confirmado?: string; siguiente?: string; inactivo?: string }> };

// Solo rutas internas (evita redirigir a otra página web)

const VENTAJAS = [
  "Precio por mayor que se aplica solo",
  "Pedidos completos por WhatsApp",
  "Envíos por agencia a todo el Perú",
  "Fotos desde tu celular",
];

export default async function Entrar({ searchParams }: Props) {
  const { confirmado, siguiente, inactivo } = await searchParams;
  const destino = destinoSeguro(siguiente);
  const supabase = await crearClienteServidor();
  const { data } = await supabase.auth.getUser();
  if (data.user) redirect(destino);

  return (
    <main className="min-h-dvh bg-crema lg:grid lg:grid-cols-2">
      <section className="relative overflow-hidden bg-mag px-5 pb-10 pt-8 text-white sm:px-10 lg:flex lg:flex-col lg:justify-between lg:p-14">
        <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-white/10" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-32 -left-16 h-80 w-80 rounded-full bg-corn/20" aria-hidden="true" />
        <div className="relative">
          <Logo claro />
          <h1 className="mt-8 max-w-md font-display text-3xl font-extrabold leading-tight sm:text-4xl lg:mt-16 lg:text-5xl">
            Tu catálogo mayorista en minutos
          </h1>
          <p className="mt-3 max-w-md text-white/85 sm:text-lg">
            Sube tus productos con precio por menor y por mayor, y recibe pedidos por WhatsApp de todo el Perú.
          </p>
          <ul className="mt-6 hidden space-y-3 sm:block">
            {VENTAJAS.map((v) => (
              <li key={v} className="flex items-center gap-3 font-semibold">
                <span className="grid h-7 w-7 place-items-center rounded-full bg-corn text-sm text-ink" aria-hidden="true">✓</span>
                {v}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative mt-10 hidden text-sm text-white/70 lg:block">Aplicación en desarrollo · gratis para negocios mayoristas.</p>
      </section>
      <section className="flex items-start justify-center px-5 py-8 sm:px-10 lg:items-center lg:py-14">
        <div className="w-full max-w-md">
          <FormularioEntrar confirmado={confirmado === "1"} siguiente={destino} inactivo={inactivo === "1"} />
        </div>
      </section>
    </main>
  );
}
