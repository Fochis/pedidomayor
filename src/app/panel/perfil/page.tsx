import { exigirTienda, obtenerMiNombre } from "@/lib/miTienda";
import FormularioPerfil from "./FormularioPerfil";

export const metadata = { title: "Perfil · PedidoMayor" };

export default async function PaginaPerfil() {
  const { user, tienda } = await exigirTienda();
  const nombre = await obtenerMiNombre();
  return <FormularioPerfil tienda={tienda} correo={user.email ?? ""} usuarioId={user.id} miNombre={nombre} />;
}
