"use client";

import { useState } from "react";
import type { FilaProducto, FilaVariante } from "@/lib/db";
import { diaClave } from "@/lib/formato";
import { descargarExcel, nombreArchivo, type Hoja } from "@/lib/excel";

type Fila = { p: FilaProducto; v: FilaVariante };

// Inventario en Excel: una hoja con los productos y otra con el stock por talla y color
export default function ExportarInventario({ productos, tienda }: { productos: FilaProducto[]; tienda: string }) {
  const [ocupado, setOcupado] = useState(false);

  async function descargar() {
    setOcupado(true);
    try {
      const hojaProductos: Hoja<FilaProducto> = {
        nombre: "Productos",
        filas: productos,
        columnas: [
          { titulo: "Producto", ancho: 36, valor: (p) => p.nombre },
          { titulo: "Categoría", ancho: 16, valor: (p) => p.categoria },
          { titulo: "En catálogo", ancho: 12, valor: (p) => (p.activo ? "Visible" : "Oculto") },
          { titulo: "Precio por menor", ancho: 14, tipo: "soles", valor: (p) => Number(p.precio_menor) },
          { titulo: "Precio por mayor", ancho: 14, tipo: "soles", valor: (p) => Number(p.precio_mayor) },
          { titulo: "Por mayor desde (und.)", ancho: 12, tipo: "numero", valor: (p) => p.minimo_mayor },
          { titulo: "Más precios por mayor", ancho: 26, valor: (p) => (p.escalas ?? []).map((e) => `desde ${e.desde}: S/ ${Number(e.precio).toFixed(2)}`).join(" · ") },
          { titulo: "Stock", ancho: 10, tipo: "numero", valor: (p) => p.stock },
          { titulo: "Avisar con (stock mínimo)", ancho: 12, tipo: "numero", valor: (p) => (p.stock === null ? null : p.stock_minimo) },
          { titulo: "Valor a precio por mayor", ancho: 15, tipo: "soles", valor: (p) => (p.stock === null ? null : p.stock * Number(p.precio_mayor)) },
          { titulo: "Tallas y colores", ancho: 12, tipo: "numero", valor: (p) => p.variantes?.length || null },
        ],
      };
      const filas: Fila[] = productos.flatMap((p) => [...(p.variantes ?? [])].sort((a, b) => a.orden - b.orden).map((v) => ({ p, v })));
      const hojas: Hoja<any>[] = [hojaProductos]; // eslint-disable-line @typescript-eslint/no-explicit-any
      if (filas.length) {
        hojas.push({
          nombre: "Tallas y colores",
          filas,
          columnas: [
            { titulo: "Producto", ancho: 36, valor: (f: Fila) => f.p.nombre },
            { titulo: "Talla", ancho: 10, tipo: "texto", valor: (f: Fila) => f.v.talla },
            { titulo: "Color", ancho: 14, valor: (f: Fila) => f.v.color },
            { titulo: "Stock", ancho: 10, tipo: "numero", valor: (f: Fila) => f.v.stock },
          ],
        });
      }
      await descargarExcel(nombreArchivo("inventario", tienda, diaClave(new Date())), hojas);
    } finally {
      setOcupado(false);
    }
  }

  return (
    <button className="btn-secundario" disabled={ocupado || !productos.length} onClick={descargar}>
      {ocupado ? "Armando…" : "⬇️ Excel"}
    </button>
  );
}
