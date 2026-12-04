import { CORREO_CONTACTO } from "@/lib/legal";

// Cómo escribirnos (se muestra en las páginas legales)
export default function CanalContacto() {
  return CORREO_CONTACTO ? (
    <a className="font-semibold text-mag" href={`mailto:${CORREO_CONTACTO}`}>{CORREO_CONTACTO}</a>
  ) : (
    <span>el correo de contacto de PedidoMayor, que publicaremos en esta página antes del lanzamiento oficial</span>
  );
}
