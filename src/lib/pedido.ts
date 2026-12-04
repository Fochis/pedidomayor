import type { Escala, Producto, Tienda, Variante } from "./tiendas";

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

// Carrito guardado en el celular: lo ajusta al stock de hoy (quita lo agotado o que ya no existe)
export function ajustarAlStock(tienda: Tienda, carrito: Carrito): Carrito {
  const limpio: Carrito = {};
  for (const [clave, cantidad] of Object.entries(carrito)) {
    const [id, varianteId] = clave.split("~");
    const p = tienda.productos.find((x) => x.id === id);
    if (!p || !(cantidad > 0)) continue;
    const v = varianteId ? p.variantes?.find((x) => x.id === varianteId) : undefined;
    if (varianteId ? !v : p.variantes?.length) continue;
    const stock = v ? v.stock : p.stock;
    const n = stock == null ? Math.floor(cantidad) : Math.min(Math.floor(cantidad), stock);
    if (n > 0) limpio[clave] = n;
  }
  return limpio;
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

// Todos los precios por mayor del producto, de menos a más unidades
export function escalasDe(p: Producto): Escala[] {
  return [{ desde: p.minimoMayor, precio: p.precioMayor }, ...[...(p.escalas ?? [])].sort((a, b) => a.desde - b.desde)];
}

// Precio por unidad según cuántas unidades del producto lleva (sumando tallas y colores)
export function precioUnitario(p: Producto, cantidad: number) {
  let precio = p.precioMenor;
  for (const e of escalasDe(p)) if (cantidad >= e.desde) precio = e.precio;
  return precio;
}

// Próximo precio más bajo que todavía no alcanza (para decirle "faltan N para S/ X")
export function siguienteEscala(p: Producto, cantidad: number): Escala | undefined {
  return escalasDe(p).find((e) => e.desde > cantidad);
}

// Mensaje corto según cuántas lleva: "Faltan 5 para precio por mayor" o "✓ S/ 12.00 c/u · faltan 38 para S/ 11.00"
export function avisoEscala(p: Producto, cantidad: number) {
  const conMayor = cantidad >= p.minimoMayor;
  const sig = siguienteEscala(p, cantidad);
  if (!conMayor) return { conMayor, texto: `Faltan ${p.minimoMayor - cantidad} para precio por mayor` };
  const actual = soles(precioUnitario(p, cantidad));
  if (sig) return { conMayor, texto: `✓ ${actual} c/u · faltan ${sig.desde - cantidad} para ${soles(sig.precio)}` };
  return { conMayor, texto: p.escalas?.length ? `✓ Mejor precio: ${actual} c/u` : "✓ Precio por mayor aplicado" };
}

export function calcularLineas(tienda: Tienda, carrito: Carrito): Linea[] {
  return tienda.productos.flatMap((p) => {
    const total = unidadesProducto(p, carrito);
    if (total <= 0) return [];
    const pu = precioUnitario(p, total);
    const esMayor = total >= p.minimoMayor;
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
