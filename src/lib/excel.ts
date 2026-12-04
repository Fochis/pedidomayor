// Archivos de Excel (.xlsx) que se arman en el navegador del dueño: los datos no pasan por ningún otro servidor.
import type { Cell, Row } from "write-excel-file/browser";

type Valor = string | number | Date | null | undefined;

export type Columna<T> = {
  titulo: string;
  ancho?: number; // en caracteres
  valor: (fila: T) => Valor;
  tipo?: "soles" | "numero" | "fecha" | "texto";
};

export type Hoja<T> = { nombre: string; columnas: Columna<T>[]; filas: T[] };

const FORMATO = { soles: '"S/" #,##0.00', numero: "#,##0", fecha: "dd/mm/yyyy hh:mm", texto: "@" } as const;
const LIMA_MS = 5 * 3_600_000; // Perú no cambia de hora: UTC−5 todo el año

// Excel no guarda zona horaria: se escribe la hora de Lima tal cual.
export const fechaLima = (iso: string) => new Date(new Date(iso).getTime() - LIMA_MS);

function celda<T>(c: Columna<T>, fila: T): Cell {
  const v = c.valor(fila);
  if (v === null || v === undefined || v === "") return null;
  if (c.tipo === "fecha" && v instanceof Date) return { value: v, type: Date, format: FORMATO.fecha };
  if ((c.tipo === "soles" || c.tipo === "numero") && typeof v === "number") return { value: v, type: Number, format: FORMATO[c.tipo] };
  if (c.tipo === "texto") return { value: String(v), type: String, format: FORMATO.texto };
  return { value: v as string | number };
}

// Descarga un .xlsx con una o varias hojas (encabezado en negrita y fijo arriba)
export async function descargarExcel(archivo: string, hojas: Hoja<any>[]) { // eslint-disable-line @typescript-eslint/no-explicit-any
  const { default: escribir } = await import("write-excel-file/browser"); // se carga solo al descargar
  const datos = hojas.map((h) => ({
    sheet: h.nombre.slice(0, 31),
    stickyRowsCount: 1,
    columns: h.columnas.map((c) => ({ width: c.ancho ?? 14 })),
    data: [
      h.columnas.map((c) => ({ value: c.titulo, fontWeight: "bold" as const, backgroundColor: "#F3E8EC" })),
      ...h.filas.map((f) => h.columnas.map((c) => celda(c, f))),
    ] as Row[],
  }));
  const blob = await escribir(datos).toBlob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = archivo.endsWith(".xlsx") ? archivo : `${archivo}.xlsx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

// Nombre de archivo seguro: "pedidos-textiles-andinos-2026-12-04"
export function nombreArchivo(...partes: string[]) {
  return partes
    .join("-")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}
