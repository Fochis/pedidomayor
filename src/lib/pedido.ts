import type { Producto, Tienda, Variante } from "./tiendas";

// Clave del carrito: "idProducto" o "idProducto~idVariante" (talla/color) -> cantidad
export type Carrito = Record<string, number>;

export const claveCarrito = (productoId: string, varianteId?: string) => (varianteId ? `${productoId}~${varianteId}` : productoId);

export const nombreVariante = (v: { talla?: string | null; color?: string | null }) =>
  [v.talla, v.color].filter(Boolean).join(" · ");

// Unidades de un producto sumando todas sus tallas y colores (el precio por mayor se cuenta así)
export function unidadesProducto(p: Producto, carrito: Carrito) {
  if (!p.variantes?.length) return carrito[p.id] ?? 0;
  return p.variantes.reduce((s, v) => s + (carrito[claveCarrito(p.id, v.id)] ?? 0), 0);
}

export type Linea = {
  clave: string;
  producto: Producto;
  variante?: Variante;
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
  return tienda.productos.flatMap((p) => {
    const total = unidadesProducto(p, carrito);
    if (total <= 0) return [];
    const pu = precioUnitario(p, total);
    const esMayor = total >= p.minimoMayor && pu === p.precioMayor;
    const partes: { clave: string; variante?: Variante }[] = p.variantes?.length
      ? p.variantes.map((v) => ({ clave: claveCarrito(p.id, v.id), variante: v }))
      : [{ clave: p.id }];
    return partes
      .filter((x) => (carrito[x.clave] ?? 0) > 0)
      .map(({ clave, variante }) => {
        const cantidad = carrito[clave];
        return {
          clave,
          producto: p,
          variante,
          cantidad,
          precioUnitario: pu,
          esMayor,
          subtotal: cantidad * pu,
          ahorro: cantidad * (p.precioMenor - pu),
        };
      });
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
    .map((l) => `• ${l.cantidad} × ${l.producto.nombre}${l.variante ? ` (${nombreVariante(l.variante)})` : ""} a ${soles(l.precioUnitario)}${l.esMayor ? " (por mayor)" : ""} = ${soles(l.subtotal)}`)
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
