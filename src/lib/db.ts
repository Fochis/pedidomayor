import type { Producto, Tienda } from "./tiendas";
import { armarTema } from "./tema";

// Filas tal como vienen de la base de datos
export type FilaTienda = {
  id: string;
  dueno: string;
  slug: string;
  nombre: string;
  descripcion: string;
  whatsapp: string;
  pagos: string[];
  agencias: string[];
  ciudad: string | null;
  direccion: string | null;
  horario: string | null;
  horario_semana?: (import("./horario").Tramo | null)[] | null; // fase 22
  tipo_local?: "virtual" | "fisica";
  referencia?: string | null;
  ubicacion_lat?: number | string | null;
  ubicacion_lng?: number | string | null;
  ruc: string | null;
  logo_url: string | null;
  color_principal: string | null;
  color_acento: string | null;
  color_fondo: string | null;
  estilo_cabecera: "solido" | "degradado";
  avisar_pedidos?: boolean;
  cancelar_sin_pago_dias?: number | null; // fase 32: null = nunca
  pausada?: boolean; // la pausó el administrador (fase 14)
  pausada_motivo?: string | null;
  plan?: "gratis" | "pro"; // fase 15
  plan_hasta?: string | null;
  plan_solicitado?: string | null;
};

// Columnas de tiendas que puede leer cualquiera (fase 26). Las demás (dueño, plan, motivo de pausa,
// avisos) solo las ven el dueño y su equipo con la función mi_tienda().
export const COLUMNAS_PUBLICAS_TIENDA =
  "id, slug, nombre, descripcion, whatsapp, pagos, agencias, creado, ciudad, direccion, horario, ruc, logo_url, color_principal, color_acento, color_fondo, estilo_cabecera, pausada, horario_semana, tipo_local, referencia, ubicacion_lat, ubicacion_lng";

// Sucursales de una tienda física (fase 23)
export type FilaSucursal = {
  id: string;
  tienda_id: string;
  nombre: string | null;
  direccion: string;
  referencia: string | null;
  lat: number | string | null;
  lng: number | string | null;
  orden: number;
};

const punto = (lat: number | string | null | undefined, lng: number | string | null | undefined) =>
  lat != null && lng != null ? { lat: Number(lat), lng: Number(lng) } : undefined;

export type FilaProducto = {
  id: string;
  tienda_id: string;
  nombre: string;
  categoria: string;
  precio_menor: number | string;
  precio_mayor: number | string;
  minimo_mayor: number;
  escalas?: { desde: number; precio: number | string }[] | null; // más precios por mayor (fase 13)
  foto_url: string | null;
  activo: boolean;
  stock: number | null;
  stock_minimo: number;
  creado: string;
  variantes?: FilaVariante[]; // tallas y colores (si la consulta las trae)
};

// Fase 33: historial de stock (lo escriben los triggers de la base)
export type FilaMovimiento = {
  id: number;
  tienda_id: string;
  producto_id: string | null;
  variante_id: string | null;
  producto: string;
  variante: string | null;
  antes: number | null;
  despues: number | null;
  cambio: number;
  motivo: "pedido" | "cancelado" | "cancelado_solo" | "reabierto" | "pagado" | "ajuste";
  pedido: string | null;
  usuario: string | null;
  usuario_nombre: string | null;
  creado: string;
};

export type FilaVariante = {
  id: string;
  producto_id: string;
  talla: string | null;
  color: string | null;
  stock: number | null;
  orden: number;
};

export type EstadoPedido = "nuevo" | "pagado" | "enviado" | "entregado" | "cancelado";

export type ItemPedido = {
  producto_id: string;
  variante_id?: string;
  variante?: string; // "M · Negro"
  nombre: string;
  cantidad: number;
  pidio?: number; // fase 31: lo que el cliente quería, si no alcanzó el stock
  precio: number;
  por_mayor: boolean;
  subtotal: number;
};

export type FilaPedido = {
  id: string;
  codigo: string;
  tienda_id: string;
  cliente_nombre: string;
  cliente_celular: string;
  ciudad: string;
  agencia: string;
  pago: string;
  items: ItemPedido[];
  unidades: number;
  total: number | string;
  ahorro: number | string;
  estado: EstadoPedido;
  creado: string;
  comprobante?: string | null;
  comprobante_subido?: string | null;
  cancelado_solo?: boolean; // fase 32: lo canceló la base por no pagarse a tiempo
  guia?: string | null;
  guia_clave?: string | null;
};

export const ESTADOS: { valor: EstadoPedido; texto: string; clase: string }[] = [
  { valor: "nuevo", texto: "Nuevo", clase: "bg-corn-claro text-cafe" },
  { valor: "pagado", texto: "Pagado", clase: "bg-sky-100 text-sky-800" },
  { valor: "enviado", texto: "Enviado", clase: "bg-violet-100 text-violet-800" },
  { valor: "entregado", texto: "Entregado", clase: "bg-verde-claro text-verde" },
  { valor: "cancelado", texto: "Cancelado", clase: "bg-linea text-suave" },
];

// Pedidos que ya cuentan como venta
export const ES_VENTA = (e: EstadoPedido) => e === "pagado" || e === "enviado" || e === "entregado";

const COLORES = ["#2a9d8f", "#b0124f", "#d99a00", "#ff6a3d", "#264653", "#7a5c66"];

export function aProducto(f: FilaProducto, i: number): Producto {
  return {
    id: f.id,
    nombre: f.nombre,
    categoria: f.categoria,
    precioMenor: Number(f.precio_menor),
    precioMayor: Number(f.precio_mayor),
    minimoMayor: f.minimo_mayor,
    escalas: (f.escalas ?? []).map((e) => ({ desde: Number(e.desde), precio: Number(e.precio) })),
    color: COLORES[i % COLORES.length],
    forma: "polera",
    fotoUrl: f.foto_url ?? undefined,
    stock: f.stock,
    variantes: f.variantes?.length
      ? [...f.variantes]
          .sort((a, b) => a.orden - b.orden)
          .map((v) => ({ id: v.id, talla: v.talla ?? undefined, color: v.color ?? undefined, stock: v.stock }))
      : undefined,
  };
}

export function aTienda(t: FilaTienda, productos: FilaProducto[], sucursales: FilaSucursal[] = []): Tienda {
  const fisica = t.tipo_local === "fisica";
  const lista = fisica
    ? sucursales.length
      ? [...sucursales].sort((a, b) => a.orden - b.orden).map((s) => ({
          nombre: s.nombre ?? undefined,
          direccion: s.direccion,
          referencia: s.referencia ?? undefined,
          ubicacion: punto(s.lat, s.lng),
        }))
      : t.direccion
        ? [{ direccion: t.direccion, referencia: t.referencia ?? undefined, ubicacion: punto(t.ubicacion_lat, t.ubicacion_lng) }]
        : []
    : [];
  return {
    sucursales: lista,
    slug: t.slug,
    nombre: t.nombre,
    pausada: t.pausada ?? false,
    descripcion: t.descripcion,
    whatsapp: t.whatsapp,
    pagos: t.pagos.length ? t.pagos : ["Yape"],
    agencias: t.agencias.length ? t.agencias : ["Otra agencia"],
    productos: productos.map(aProducto),
    logoUrl: t.logo_url ?? undefined,
    ciudad: t.ciudad ?? undefined,
    horario: t.horario ?? undefined,
    horarioSemana: t.horario_semana ?? undefined,
    tipoLocal: t.tipo_local ?? "virtual",
    direccion: t.tipo_local === "fisica" ? t.direccion ?? undefined : undefined,
    referencia: t.tipo_local === "fisica" ? t.referencia ?? undefined : undefined,
    ubicacion: fisica ? punto(t.ubicacion_lat, t.ubicacion_lng) : undefined,
    tema: armarTema({ principal: t.color_principal, acento: t.color_acento, fondo: t.color_fondo, cabecera: t.estilo_cabecera }),
  };
}

// Links que no pueden usar las tiendas porque son páginas de la app
export const SLUGS_RESERVADOS = ["panel", "entrar", "salir", "auth", "api", "admin", "recuperar", "nueva-clave", "terminos", "privacidad", "textiles-ejemplo", "sin-conexion", "iconos", "planes", "unirse", "fotos"];

export function aSlug(texto: string) {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

export const PAGOS_OPCIONES = ["Yape", "Plin", "Transferencia", "Contra entrega"];
export const AGENCIAS_OPCIONES = ["Shalom", "Olva Courier", "Marvisur", "Cruz del Sur Cargo", "Flores", "Otra agencia"];
