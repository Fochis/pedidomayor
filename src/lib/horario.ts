// Horario de atención por días (lunes a domingo) y ubicación de la tienda.

export type Tramo = { abre: string; cierra: string }; // "08:00" a "18:00"
export type Semana = (Tramo | null)[]; // 7 días, lunes = 0; null = cerrado

export const DIAS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
const CORTOS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

export function semanaVacia(): Semana {
  return [0, 1, 2, 3, 4, 5, 6].map((i) => (i < 6 ? { abre: "09:00", cierra: "18:00" } : null));
}

export function semanaValida(s: unknown): s is Semana {
  return (
    Array.isArray(s) &&
    s.length === 7 &&
    s.every((d) => d === null || (typeof d === "object" && /^([01]\d|2[0-3]):[0-5]\d$/.test(d.abre) && /^([01]\d|2[0-3]):[0-5]\d$/.test(d.cierra) && d.cierra > d.abre))
  );
}

// "08:00" → "8 a. m." · "13:30" → "1:30 p. m."
export function hora12(h: string) {
  const [hh, mm] = h.split(":").map(Number);
  const sufijo = hh < 12 ? "a. m." : "p. m.";
  const h12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${h12}${mm ? `:${String(mm).padStart(2, "0")}` : ""} ${sufijo}`;
}

const igual = (a: Tramo | null, b: Tramo | null) => (a === null ? b === null : b !== null && a.abre === b.abre && a.cierra === b.cierra);

// Junta días seguidos con el mismo horario: "Lun a Vie 8 a. m. – 10 p. m. · Sáb 9 a. m. – 2 p. m."
export function resumirSemana(s: Semana): string {
  const partes: string[] = [];
  let i = 0;
  while (i < 7) {
    let j = i;
    while (j + 1 < 7 && igual(s[j + 1], s[i])) j++;
    const t = s[i];
    if (t) {
      const dias = i === j ? CORTOS[i] : `${CORTOS[i]} ${j === i + 1 ? "y" : "a"} ${CORTOS[j]}`;
      partes.push(`${dias} ${hora12(t.abre)} – ${hora12(t.cierra)}`);
    }
    i = j + 1;
  }
  return partes.length ? partes.join(" · ") : "Cerrado";
}

// Día y hora actuales en el Perú (Lima), sin depender de la zona del celular
export function ahoraEnLima(fecha = new Date()) {
  const partes = new Intl.DateTimeFormat("en-US", { timeZone: "America/Lima", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(fecha);
  const valor = (t: string) => partes.find((p) => p.type === t)?.value ?? "";
  const dia = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(valor("weekday"));
  return { dia, hora: `${valor("hour")}:${valor("minute")}` };
}

// ¿Está atendiendo ahora? Devuelve el texto para el cliente.
export function estadoAhora(s: Semana, fecha = new Date()): { abierto: boolean; texto: string } {
  const { dia, hora } = ahoraEnLima(fecha);
  const hoy = s[dia];
  if (hoy && hora >= hoy.abre && hora < hoy.cierra) return { abierto: true, texto: `Abierto ahora · hasta las ${hora12(hoy.cierra)}` };
  if (hoy && hora < hoy.abre) return { abierto: false, texto: `Cerrado · abre hoy a las ${hora12(hoy.abre)}` };
  for (let k = 1; k <= 7; k++) {
    const d = (dia + k) % 7;
    const t = s[d];
    if (t) return { abierto: false, texto: `Cerrado · abre ${k === 1 ? "mañana" : `el ${DIAS[d].toLowerCase()}`} a las ${hora12(t.abre)}` };
  }
  return { abierto: false, texto: "Cerrado" };
}

// Ubicación: acepta "lat, lng" o un link de Google Maps (…/@-12.05,-77.04,17z o ?q=-12.05,-77.04)
export function leerUbicacion(texto: string): { lat: number; lng: number } | null {
  const t = decodeURIComponent(texto.trim());
  // !3d…!4d es el punto exacto del lugar; @… es el centro de la pantalla (va después)
  const m =
    t.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/) ??
    t.match(/@(-?\d+\.\d+),\s*(-?\d+\.\d+)/) ??
    t.match(/[?&](?:q|query|ll|destination)=(-?\d+\.\d+),\s*(-?\d+\.\d+)/) ??
    t.match(/^(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)$/);
  if (!m) return null;
  const lat = Number(m[1]);
  const lng = Number(m[2]);
  return enPeru(lat, lng) ? { lat: redondear(lat), lng: redondear(lng) } : null;
}

// Links cortos de Google Maps (maps.app.goo.gl/…): hay que abrirlos para ver el punto
const HOSTS_CORTOS = ["maps.app.goo.gl", "goo.gl"];
const HOSTS_GOOGLE = /^(www\.|maps\.)?google\.[a-z.]{2,6}$/;

export function tipoDeLink(texto: string): "corto" | "google" | null {
  try {
    const u = new URL(texto.trim());
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    if (HOSTS_CORTOS.includes(u.hostname) && (u.hostname !== "goo.gl" || u.pathname.startsWith("/maps"))) return "corto";
    if (HOSTS_GOOGLE.test(u.hostname)) return "google";
    return null;
  } catch {
    return null;
  }
}

export function enPeru(lat: number, lng: number) {
  return lat >= -18.6 && lat <= 0.2 && lng >= -81.5 && lng <= -68.5;
}

const redondear = (n: number) => Math.round(n * 1e6) / 1e6;

export function linkComoLlegar(lat: number, lng: number) {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
}

// Mapa sin claves ni cuentas (OpenStreetMap)
export function mapaEmbebido(lat: number, lng: number) {
  const d = 0.004;
  return `https://www.openstreetmap.org/export/embed.html?bbox=${lng - d},${lat - d},${lng + d},${lat + d}&layer=mapnik&marker=${lat},${lng}`;
}
