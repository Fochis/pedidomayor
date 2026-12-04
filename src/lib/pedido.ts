import type { Producto, Tienda } from "./tiendas";

export type Carrito = Record<string, number>; // id de producto -> cantidad

export type Linea = {
  producto: Producto;
  cantidad: number;
  precioUnitario: number;
  esMayor: boolean;
  subtotal: number;
  ahorro: number;
};

export type DatosEnvio = {
  nombre: string; // nombre y apellido del cliente
  dni: string;
  celular: string;
  ciudad: string;
  agencia: string;
  pago: string;
};

export type ErroresCliente = Partial<Record<"nombre" | "dni" | "celular", string>>;

// Revisa los datos que la agencia pide para enviar y recoger el paquete.
export function validarCliente(e: DatosEnvio): ErroresCliente {
  const errores: ErroresCliente = {};
  const nombre = e.nombre.trim().replace(/\s+/g, " ");
  if (nombre.split(" ").length < 2 || nombre.length < 5) errores.nombre = "Escribe tu nombre y apellido.";
  if (!/^\d{8}$/.test(e.dni.replace(/\D/g, ""))) errores.dni = "El DNI debe tener 8 dígitos.";
  if (!/^9\d{8}$/.test(e.celular.replace(/\D/g, ""))) errores.celular = "El celular debe tener 9 dígitos y empezar con 9.";
  return errores;
}

const formatoCelular = (c: string) => c.replace(/\D/g, "").replace(/(\d{3})(\d{3})(\d{3})/, "$1 $2 $3");

export const soles = (n: number) => `S/ ${n.toFixed(2)}`;

export function precioUnitario(p: Producto, cantidad: number) {
  return cantidad >= p.minimoMayor ? p.precioMayor : p.precioMenor;
}

export function calcularLineas(tienda: Tienda, carrito: Carrito): Linea[] {
  return tienda.productos
    .filter((p) => (carrito[p.id] ?? 0) > 0)
    .map((p) => {
      const cantidad = carrito[p.id];
      const pu = precioUnitario(p, cantidad);
      return {
        producto: p,
        cantidad,
        precioUnitario: pu,
        esMayor: pu === p.precioMayor && cantidad >= p.minimoMayor,
        subtotal: cantidad * pu,
        ahorro: cantidad * (p.precioMenor - pu),
      };
    });
}

export function totales(lineas: Linea[]) {
  return {
    unidades: lineas.reduce((s, l) => s + l.cantidad, 0),
    total: lineas.reduce((s, l) => s + l.subtotal, 0),
    ahorro: lineas.reduce((s, l) => s + l.ahorro, 0),
  };
}

export function mensajeWhatsApp(tienda: Tienda, lineas: Linea[], envio: DatosEnvio, codigo?: string) {
  const { total } = totales(lineas);
  const detalle = lineas
    .map((l) => `• ${l.cantidad} × ${l.producto.nombre} a ${soles(l.precioUnitario)}${l.esMayor ? " (por mayor)" : ""} = ${soles(l.subtotal)}`)
    .join("\n");
  return [
    `Hola ${tienda.nombre}, quiero hacer este pedido${codigo ? ` (N.° ${codigo})` : ""}:`,
    "",
    detalle,
    "",
    `Total: ${soles(total)}`,
    "",
    "*Mis datos para el envío*",
    `Nombre y apellido: ${envio.nombre.trim().replace(/\s+/g, " ") || "-"}`,
    `DNI: ${envio.dni.replace(/\D/g, "") || "-"}`,
    `Celular: ${formatoCelular(envio.celular) || "-"}`,
    `Envío a: ${envio.ciudad} por ${envio.agencia}`,
    `Pago: ${envio.pago}`,
  ].join("\n");
}

export function linkWhatsApp(numero: string, texto: string) {
  return `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`;
}
