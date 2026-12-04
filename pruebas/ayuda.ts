import type { Producto, Tienda } from "@/lib/tiendas";

// Producto de prueba: S/ 18 por menor, S/ 12 desde 12 unidades
export function producto(extra: Partial<Producto> = {}): Producto {
  return { id: "p1", nombre: "Polera", categoria: "Poleras", precioMenor: 18, precioMayor: 12, minimoMayor: 12, color: "#000", forma: "polera", ...extra };
}

export function tienda(productos: Producto[]): Tienda {
  return { slug: "prueba", nombre: "Tienda Prueba", descripcion: "", whatsapp: "51999999999", pagos: ["Yape"], agencias: ["Shalom"], productos };
}
