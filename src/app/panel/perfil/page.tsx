import { exigirTienda, obtenerMiNombre } from "@/lib/miTienda";
import Link from "next/link";
import FormularioPerfil from "./FormularioPerfil";
import { PLANES, planDe } from "@/lib/planes";

export const metadata = { title: "Perfil · PedidoMayor" };

export default async function PaginaPerfil() {
  const { user, tienda } = await exigirTienda();
  const nombre = await obtenerMiNombre();
  const plan = planDe(tienda);
  return (
    <>
      <div className="contenedor pt-6 lg:hidden">
        <Link href="/panel/plan" className="tarjeta flex items-center justify-between gap-2">
          <span><span className="text-sm text-suave">Tu plan:</span> <b>{PLANES[plan].nombre}</b></span>
          <span className="text-sm font-semibold text-mag">Ver planes →</span>
        </Link>
      </div>
      <FormularioPerfil tienda={tienda} correo={user.email ?? ""} usuarioId={user.id} miNombre={nombre} />
    </>
  );
}
