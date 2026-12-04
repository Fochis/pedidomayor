// Colores del catálogo de cada negocio y reglas para que siempre se lean bien.
import type { CSSProperties } from "react";

export type Tema = {
  principal: string; // cabecera y botones (texto blanco encima)
  acento: string; // etiquetas de oferta y detalles (texto oscuro encima)
  fondo: string; // fondo de la página (texto oscuro encima)
  cabecera: "solido" | "degradado";
};

export const TEMA_BASE: Tema = { principal: "#b0124f", acento: "#f6b927", fondo: "#fbf7f2", cabecera: "degradado" };

export const RUBROS: { nombre: string; emoji: string; tema: Tema }[] = [
  { nombre: "PedidoMayor (original)", emoji: "🛍️", tema: TEMA_BASE },
  { nombre: "Ropa y moda", emoji: "👗", tema: { principal: "#9d174d", acento: "#f9a8d4", fondo: "#fdf2f8", cabecera: "degradado" } },
  { nombre: "Textiles andinos", emoji: "🧶", tema: { principal: "#9a3412", acento: "#fbbf24", fondo: "#fff7ed", cabecera: "degradado" } },
  { nombre: "Calzado y cuero", emoji: "👞", tema: { principal: "#78350f", acento: "#fcd34d", fondo: "#fefaf3", cabecera: "solido" } },
  { nombre: "Abarrotes y alimentos", emoji: "🛒", tema: { principal: "#166534", acento: "#fde047", fondo: "#f7fbf3", cabecera: "degradado" } },
  { nombre: "Ferretería y construcción", emoji: "🔧", tema: { principal: "#c2410c", acento: "#fde68a", fondo: "#f8f7f5", cabecera: "solido" } },
  { nombre: "Belleza y cosméticos", emoji: "💄", tema: { principal: "#be185d", acento: "#fbcfe8", fondo: "#fff5f9", cabecera: "degradado" } },
  { nombre: "Juguetes y niños", emoji: "🧸", tema: { principal: "#1d4ed8", acento: "#facc15", fondo: "#f5f8ff", cabecera: "degradado" } },
  { nombre: "Tecnología y celulares", emoji: "📱", tema: { principal: "#0f172a", acento: "#67e8f9", fondo: "#f6f8fb", cabecera: "degradado" } },
  { nombre: "Librería y útiles", emoji: "📚", tema: { principal: "#4338ca", acento: "#a5f3fc", fondo: "#f7f7fd", cabecera: "solido" } },
  { nombre: "Joyería y accesorios", emoji: "💍", tema: { principal: "#1c1917", acento: "#e7c46b", fondo: "#faf8f3", cabecera: "solido" } },
  { nombre: "Hogar y bazar", emoji: "🏠", tema: { principal: "#0f766e", acento: "#fdba74", fondo: "#f4faf9", cabecera: "degradado" } },
];

const esHex = (c: unknown): c is string => typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c);

function rgb(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function aHex([r, g, b]: number[]) {
  return "#" + [r, g, b].map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0")).join("");
}

function luminancia(hex: string) {
  const [r, g, b] = rgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

// Contraste WCAG entre dos colores (1 a 21). 4.5 o más se lee bien.
export function contraste(a: string, b: string) {
  const [l1, l2] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

const mezclar = (hex: string, con: number[], peso: number) => aHex(rgb(hex).map((v, i) => v + (con[i] - v) * peso));
export const oscurecer = (hex: string, peso: number) => mezclar(hex, [0, 0, 0], peso);
export const aclarar = (hex: string, peso: number) => mezclar(hex, [255, 255, 255], peso);

const TINTA = "#1d1116";

export type RevisionTema = { campo: keyof Tema; texto: string }[];

// Revisa que el cliente pueda leer todo con esos colores.
export function revisarTema(t: Tema): RevisionTema {
  const avisos: RevisionTema = [];
  if (contraste(t.principal, "#ffffff") < 4.5) avisos.push({ campo: "principal", texto: "El color principal es muy claro: las letras blancas de la cabecera y los botones no se leerían. Elige un tono más oscuro." });
  if (contraste(t.acento, TINTA) < 4.5) avisos.push({ campo: "acento", texto: "El color de acento es muy oscuro: las letras de las ofertas no se leerían. Elige un tono más claro." });
  if (contraste(t.fondo, TINTA) < 12) avisos.push({ campo: "fondo", texto: "El fondo es muy oscuro o muy intenso: usa un tono claro para que los textos se lean bien." });
  return avisos;
}

// Une lo guardado en la base de datos con los colores por defecto.
export function armarTema(d: { principal?: string | null; acento?: string | null; fondo?: string | null; cabecera?: string | null }): Tema {
  const t: Tema = {
    principal: esHex(d.principal) ? d.principal.toLowerCase() : TEMA_BASE.principal,
    acento: esHex(d.acento) ? d.acento.toLowerCase() : TEMA_BASE.acento,
    fondo: esHex(d.fondo) ? d.fondo.toLowerCase() : TEMA_BASE.fondo,
    cabecera: d.cabecera === "solido" ? "solido" : "degradado",
  };
  // Si algo quedó ilegible, volvemos al color original de ese campo.
  for (const a of revisarTema(t)) (t[a.campo] as string) = TEMA_BASE[a.campo] as string;
  return t;
}

// Variables CSS que cambian los colores de la marca dentro de un bloque.
export function variablesTema(t: Tema): CSSProperties {
  return {
    "--color-mag": t.principal,
    "--color-mag-oscuro": oscurecer(t.principal, 0.25),
    "--color-corn": t.acento,
    "--color-corn-claro": aclarar(t.acento, 0.75),
    "--color-cafe": oscurecer(t.acento, 0.6),
    "--color-crema": t.fondo,
  } as CSSProperties;
}

export const mismoTema = (a: Tema, b: Tema) =>
  a.principal === b.principal && a.acento === b.acento && a.fondo === b.fondo && a.cabecera === b.cabecera;
