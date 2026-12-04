import { ES_VENTA, type EstadoPedido } from "./db";

// Lo que se necesita de cada pedido para armar la lista de clientes
export type PedidoCliente = {
  codigo: string;
  cliente_nombre: string;
  cliente_celular: string;
  ciudad: string;
  total: number | string;
  unidades: number;
  estado: EstadoPedido;
  creado: string;
};

export type Cliente = {
  celular: string;
  nombre: string;
  ciudad: string;
  compras: number; // pedidos pagados, enviados o entregados
  gastado: number; // suma de esas compras
  unidades: number;
  porConfirmar: number; // pedidos Nuevos
  ultimo: string; // fecha del último pedido (cualquier estado)
  primero: string;
};

// Un cliente = un número de celular. Nombre y ciudad salen de su pedido más reciente.
export function agruparClientes(pedidos: PedidoCliente[]): Cliente[] {
  const mapa = new Map<string, Cliente>();
  const ordenados = [...pedidos].sort((a, b) => b.creado.localeCompare(a.creado));
  for (const p of ordenados) {
    const celular = p.cliente_celular.replace(/\D/g, "");
    if (!celular) continue;
    let c = mapa.get(celular);
    if (!c) {
      c = { celular, nombre: p.cliente_nombre, ciudad: p.ciudad, compras: 0, gastado: 0, unidades: 0, porConfirmar: 0, ultimo: p.creado, primero: p.creado };
      mapa.set(celular, c);
    }
    c.primero = p.creado;
    if (ES_VENTA(p.estado)) {
      c.compras += 1;
      c.gastado += Number(p.total);
      c.unidades += p.unidades;
    } else if (p.estado === "nuevo") {
      c.porConfirmar += 1;
    }
  }
  return [...mapa.values()];
}

export const DIAS_INACTIVO = 60;
export const esFrecuente = (c: Cliente) => c.compras >= 3;
export const esInactivo = (c: Cliente) => c.compras > 0 && Date.now() - new Date(c.ultimo).getTime() > DIAS_INACTIVO * 86_400_000;
