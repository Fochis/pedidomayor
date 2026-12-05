// Fase 34: lo que ve el cliente de su pedido (lo devuelve seguimiento_pedido; sin nombre, celular ni clave de recojo)
export type ItemSeguimiento = { nombre: string; variante?: string; cantidad: number; pidio?: number; precio: number; subtotal: number };

export type Seguimiento = {
  id: string;
  codigo: string;
  estado: "nuevo" | "pagado" | "enviado" | "entregado" | "cancelado";
  creado: string;
  actualizado: string | null;
  total: number | string;
  ahorro: number | string;
  unidades: number;
  pago: string;
  agencia: string;
  ciudad: string;
  guia: string | null;
  cancelado_solo: boolean;
  tiene_comprobante: boolean;
  puede_subir: boolean;
  cancela_el: string | null;
  items: ItemSeguimiento[];
};

export type Paso = { titulo: string; detalle: string; hecho: boolean; actual: boolean };

const ORDEN = ["nuevo", "pagado", "enviado", "entregado"] as const;

// Los 4 pasos del pedido. Con "cancelado" no hay pasos (la página muestra el aviso).
export function pasosDelPedido(p: Pick<Seguimiento, "estado" | "agencia" | "tiene_comprobante">): Paso[] {
  if (p.estado === "cancelado") return [];
  const i = ORDEN.indexOf(p.estado);
  const pasos = [
    { titulo: "Pedido recibido", detalle: p.tiene_comprobante && i === 0 ? "Recibimos tu comprobante: la tienda está revisando tu pago." : "La tienda tiene tu pedido y sus unidades están separadas para ti." },
    { titulo: "Pago confirmado", detalle: "La tienda confirmó tu pago y está preparando tu paquete." },
    { titulo: "Enviado", detalle: `Tu paquete va en camino por ${p.agencia}.` },
    { titulo: "Listo para recoger", detalle: `Recógelo en ${p.agencia} con tu DNI.` },
  ];
  return pasos.map((x, n) => ({ ...x, hecho: n <= i, actual: n === i }));
}
