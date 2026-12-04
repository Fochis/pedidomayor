import { exigirDueno } from "@/lib/miTienda";
import { PLANES, planDe } from "@/lib/planes";
import Equipo, { type Invitacion, type Miembro } from "./Equipo";

export const metadata = { title: "Equipo · PedidoMayor" };

export default async function PaginaEquipo() {
  const { supabase, tienda } = await exigirDueno();
  const [{ data: miembros }, { data: invitaciones }] = await Promise.all([
    supabase.from("miembros").select("usuario, correo, creado").eq("tienda_id", tienda.id).order("creado").returns<Miembro[]>(),
    supabase.from("invitaciones").select("id, correo, codigo, expira").eq("tienda_id", tienda.id).order("creado").returns<Invitacion[]>(),
  ]);
  const plan = planDe(tienda);
  return (
    <Equipo
      tienda={tienda.nombre}
      miembros={miembros ?? []}
      invitaciones={invitaciones ?? []}
      limite={plan === "pro" ? 5 : 1}
      plan={PLANES[plan].nombre}
      esGratis={plan === "gratis"}
    />
  );
}
