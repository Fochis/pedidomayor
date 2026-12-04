// Planes de PedidoMayor. Los límites también los revisa la base de datos (fase15.sql).
export type Plan = "gratis" | "pro";

export const PLANES: Record<Plan, { nombre: string; productos: number; escalas: boolean; precio: string; incluye: string[] }> = {
  gratis: {
    nombre: "Gratis",
    productos: 30,
    escalas: false,
    precio: "S/ 0",
    incluye: [
      "Hasta 30 productos",
      "Precio por mayor automático",
      "Tallas y colores con stock",
      "Pedidos por WhatsApp y comprobante de pago",
      "Clientes, resumen de ventas y Excel",
    ],
  },
  pro: {
    nombre: "Pro",
    productos: 2000,
    escalas: true,
    precio: "Gratis mientras la aplicación está en desarrollo",
    incluye: [
      "Todo lo del plan Gratis",
      "Hasta 2000 productos",
      "Hasta 3 precios por mayor extra (ej. 50+ y 100+)",
      "Ayuda directa para armar tu catálogo",
    ],
  },
};

type ConPlan = { plan?: string | null; plan_hasta?: string | null };

// Plan vigente: si el Pro venció, vuelve a Gratis
export function planDe(t: ConPlan, ahora = Date.now()): Plan {
  return t.plan === "pro" && (!t.plan_hasta || new Date(t.plan_hasta).getTime() > ahora) ? "pro" : "gratis";
}
