import type { Metadata } from "next";
import Link from "next/link";
import Logo from "@/components/Logo";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import AceptarInvitacion from "./AceptarInvitacion";
import GuardarPendiente from "./GuardarPendiente";

export const metadata: Metadata = { title: "Invitación · PedidoMayor", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ codigo: string }> };

// Página del enlace que el dueño le manda a su ayudante
export default async function Unirse({ params }: Props) {
  const { codigo } = await params;
  const supabase = await crearClienteServidor();
  const [{ data: { user } }, { data }] = await Promise.all([
    supabase.auth.getUser(),
    supabase.rpc("ver_invitacion", { p_codigo: codigo }),
  ]);
  const inv = (data as { tienda: string; correo: string; vigente: boolean }[] | null)?.[0];
  const ruta = `/unirse/${codigo}`;
  const mismoCorreo = !!user && !!inv && user.email?.toLowerCase() === inv.correo;

  return (
    <main className="grid min-h-dvh place-items-center bg-crema p-5">
      <div className="w-full max-w-md space-y-5">
        <div className="text-center"><Logo /></div>
        <div className="tarjeta space-y-4 sm:p-6">
          {!inv || !inv.vigente ? (
            <>
              <h1 className="font-display text-xl font-extrabold">Esta invitación ya no sirve</h1>
              <p className="text-suave">Puede que haya vencido (duran 7 días), que la hayan cancelado o que ya la usaste. Pide al dueño de la tienda que te envíe una nueva.</p>
              <Link href="/panel" className="btn-secundario flex h-11 items-center justify-center">Ir a mi panel</Link>
            </>
          ) : (
            <>
              <p className="text-4xl" aria-hidden="true">🤝</p>
              <h1 className="font-display text-xl font-extrabold">Te invitaron a ayudar en {inv.tienda}</h1>
              <p className="text-suave">
                Podrás atender sus pedidos, productos y clientes desde tu propia cuenta de PedidoMayor. La invitación es para <b className="break-all text-ink">{inv.correo}</b>.
              </p>
              {!user ? (
                <div className="space-y-2">
                  <p className="text-sm">Entra o crea tu cuenta <b>con ese correo</b> y vuelve a este enlace.</p>
                  <Link href={`/entrar?siguiente=${encodeURIComponent(ruta)}`} className="btn-principal flex h-11 items-center justify-center">Entrar o crear mi cuenta</Link>
                </div>
              ) : !mismoCorreo ? (
                <div className="space-y-2">
                  <p className="rounded-xl bg-corn-claro p-3 text-sm text-cafe">
                    Entraste como <b className="break-all">{user.email}</b>, pero la invitación es para otro correo. Cierra sesión y entra con <b className="break-all">{inv.correo}</b>.
                  </p>
                  <form action="/salir" method="post">
                    <button className="btn-secundario h-11 w-full">Cerrar sesión</button>
                  </form>
                </div>
              ) : (
                <AceptarInvitacion codigo={codigo} tienda={inv.tienda} />
              )}
            </>
          )}
        </div>
        <GuardarPendiente codigo={codigo} activa={!!inv?.vigente} />
      </div>
    </main>
  );
}

