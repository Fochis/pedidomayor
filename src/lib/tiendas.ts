import type { Tema } from "./tema";
// Tienda de ejemplo (siempre disponible). Las tiendas reales vienen de Supabase.

export type Forma = "polera" | "gorro" | "chalina" | "media";

export type Producto = {
  id: string;
  nombre: string;
  categoria: string;
  precioMenor: number; // precio por unidad cuando compra poco
  precioMayor: number; // precio por unidad desde `minimoMayor`
  minimoMayor: number; // unidades desde las que aplica el precio por mayor
  escalas?: Escala[]; // más precios por mayor: desde más unidades, precio más bajo
  color: string;
  forma: Forma;
  fotoUrl?: string; // foto real subida por el negocio
  stock?: number | null; // null o ausente = no controla stock
  variantes?: Variante[]; // tallas y colores; si hay, el cliente elige una
};

export type Escala = { desde: number; precio: number };

export type Variante = {
  id: string;
  talla?: string;
  color?: string;
  stock?: number | null;
};

export type SucursalTienda = { nombre?: string; direccion: string; referencia?: string; ubicacion?: { lat: number; lng: number } };

export type Tienda = {
  slug: string; // aparece en el link: /textiles-ejemplo
  nombre: string;
  descripcion: string;
  whatsapp: string; // con 51 delante, sin + ni espacios
  pagos: string[];
  agencias: string[];
  productos: Producto[];
  logoUrl?: string;
  ciudad?: string;
  horario?: string;
  horarioSemana?: (import("./horario").Tramo | null)[]; // por días (fase 22)
  tipoLocal?: "virtual" | "fisica";
  direccion?: string;
  referencia?: string;
  ubicacion?: { lat: number; lng: number };
  sucursales?: SucursalTienda[]; // tiendas físicas, la primera es la principal (fase 23)
  tema?: Tema; // colores elegidos por el negocio
  demo?: boolean; // tienda de demostración: el pedido no llega a ninguna tienda real
  pausada?: boolean; // pausada por el administrador: no muestra el catálogo
};

export const CIUDADES = [
  "Arequipa", "Ayacucho", "Cajamarca", "Chiclayo", "Cusco", "Huancayo",
  "Huánuco", "Ica", "Iquitos", "Juliaca", "Lima", "Moquegua", "Piura",
  "Pucallpa", "Puerto Maldonado", "Puno", "Tacna", "Trujillo", "Tumbes",
];

const tiendas: Tienda[] = [
  {
    slug: "textiles-ejemplo",
    nombre: "Textiles Ejemplo",
    descripcion: "Catálogo mayorista · envíos a todo el Perú",
    whatsapp: "",
    demo: true,
    pagos: ["Yape", "Plin", "Transferencia"],
    agencias: ["Shalom", "Olva Courier", "Marvisur", "Cruz del Sur Cargo", "Otra agencia"],
    productos: [
      {
        id: "p1", nombre: "Polera algodón", categoria: "Poleras", precioMenor: 15, precioMayor: 12, minimoMayor: 12,
        escalas: [{ desde: 50, precio: 11 }, { desde: 100, precio: 10 }], color: "#2a9d8f", forma: "polera",
        variantes: ["S", "M", "L", "XL"].flatMap((talla) =>
          ["Negro", "Blanco", "Verde"].map((color) => ({ id: `p1-${talla}-${color}`, talla, color, stock: talla === "XL" && color === "Verde" ? 0 : 30 })),
        ),
      },
      { id: "p2", nombre: "Polera manga larga", categoria: "Poleras", precioMenor: 20, precioMayor: 16, minimoMayor: 12, color: "#264653", forma: "polera" },
      { id: "p3", nombre: "Chompa alpaca mix", categoria: "Chompas", precioMenor: 35, precioMayor: 25, minimoMayor: 12, color: "#b0124f", forma: "polera" },
      { id: "p4", nombre: "Gorro tejido", categoria: "Accesorios", precioMenor: 12, precioMayor: 8, minimoMayor: 12, color: "#d99a00", forma: "gorro" },
      { id: "p5", nombre: "Chalina andina", categoria: "Accesorios", precioMenor: 18, precioMayor: 13, minimoMayor: 12, color: "#ff6a3d", forma: "chalina" },
      { id: "p6", nombre: "Medias térmicas (par)", categoria: "Accesorios", precioMenor: 6, precioMayor: 4, minimoMayor: 24, color: "#7a5c66", forma: "media" },
    ],
  },
];

export function buscarTienda(slug: string): Tienda | undefined {
  return tiendas.find((t) => t.slug === slug);
}

export function listarTiendas(): Tienda[] {
  return tiendas;
}
