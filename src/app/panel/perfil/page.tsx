import { exigirTienda, obtenerMiNombre } from "@/lib/miTienda";
import Link from "next/link";
import FormularioPerfil from "./FormularioPerfil";
import CuentaAyudante from "./CuentaAyudante";
import { PLANES, planDe } from "@/lib/planes";
import type { FilaSucursal } from "@/lib/db";

export const metadata = { title: "Perfil · PedidoMayor" };

export default async function PaginaPerfil() {
  const { supabase, user, tienda, rol } = await exigirTienda();
  const nombre = await obtenerMiNombre();
  if (rol === "ayudante") {
    const { data: datos } = await supabase.from("perfiles").select("dni, celular").eq("usuario", user.id).maybeSingle();
    return (
      <CuentaAyudante
        tienda={tienda.nombre}
        correo={user.email ?? ""}
        usuarioId={user.id}
        miNombre={nombre}
        miDni={datos?.dni ?? ""}
        miCelular={datos?.celular ?? ""}
      />
    );
  }
  const plan = planDe(tienda);
  const { data: sucursales } = await supabase.from("sucursales").select("*").eq("tienda_id", tienda.id).order("orden").returns<FilaSucursal[]>();
  return (
    <>
      <div className="contenedor pt-6 lg:hidden">
        <div className="grid gap-3 sm:grid-cols-2">
          <Link href="/panel/plan" className="tarjeta flex items-center justify-between gap-2">
            <span><span className="text-sm text-suave">Tu plan:</span> <b>{PLANES[plan].nombre}</b></span>
            <span className="text-sm font-semibold text-mag">Ver planes →</span>
          </Link>
          <Link href="/panel/equipo" className="tarjeta flex items-center justify-between gap-2">
            <span><b>Tu equipo</b> <span className="text-sm text-suave">· ayudantes</span></span>
            <span className="text-sm font-semibold text-mag">Invitar →</span>
          </Link>
        </div>
      </div>
      <FormularioPerfil tienda={tienda} correo={user.email ?? ""} usuarioId={user.id} miNombre={nombre} sucursales={sucursales ?? []} />
    </>
  );
}
