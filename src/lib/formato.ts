// Utilidades de fecha y números para Perú
export const ZONA = "America/Lima";

export function diaClave(fecha: Date | string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: ZONA }).format(new Date(fecha)); // AAAA-MM-DD
}

export function fechaCorta(fecha: string) {
  return new Intl.DateTimeFormat("es-PE", { timeZone: ZONA, day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }).format(new Date(fecha));
}

export function hace(fecha: string) {
  const min = Math.round((Date.now() - new Date(fecha).getTime()) / 60000);
  if (min < 1) return "ahora";
  if (min < 60) return `hace ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.round(h / 24);
  return d === 1 ? "ayer" : `hace ${d} días`;
}

export const numero = (n: number) => new Intl.NumberFormat("es-PE").format(n);
export const solesCorto = (n: number) =>
  `S/ ${new Intl.NumberFormat("es-PE", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }).format(n)}`;
