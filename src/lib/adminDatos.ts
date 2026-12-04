// Cálculos del panel de administración (sin dependencias, para poder probarlos)

const DIA_MS = 86_400_000;
export const DIAS_AVISO_PRO = 7;

export type Cobro = {
  id: number;
  tienda_id: string | null;
  tienda_nombre: string;
  slug: string | null;
  monto: number | string;
  medio: string;
  fecha: string; // AAAA-MM-DD (día de Lima)
  nota: string | null;
  creado: string;
};

export type Semana = { semana: string; tiendas_nuevas: number; pedidos: number; ventas: number | string; cobrado: number | string };

export const MEDIOS_COBRO = ["Yape", "Plin", "Transferencia", "Efectivo", "Otro"] as const;

// Días que le quedan al Pro: null si no es Pro con fecha de fin. Negativo si ya venció.
export function diasDePro(t: { plan?: string | null; plan_hasta?: string | null }, ahora = Date.now()) {
  if (t.plan !== "pro" || !t.plan_hasta) return null;
  return Math.ceil((new Date(t.plan_hasta).getTime() - ahora) / DIA_MS);
}

// Pro que vence en los próximos 7 días o que venció hace menos de 7 días (para cobrar a tiempo)
export function proPorVencer(t: { plan?: string | null; plan_hasta?: string | null }, ahora = Date.now()) {
  const d = diasDePro(t, ahora);
  return d !== null && d <= DIAS_AVISO_PRO && d > -DIAS_AVISO_PRO;
}

export function textoVence(dias: number) {
  if (dias < 0) return dias === -1 ? "Venció ayer" : `Venció hace ${-dias} días`;
  if (dias === 0) return "Vence hoy";
  if (dias === 1) return "Vence mañana";
  return `Vence en ${dias} días`;
}

// "AAAA-MM" del día de Lima
export const mesClave = (dia: string) => dia.slice(0, 7);

export function mesAnterior(mes: string) {
  const [a, m] = mes.split("-").map(Number);
  return m === 1 ? `${a - 1}-12` : `${a}-${String(m - 1).padStart(2, "0")}`;
}

// Totales de cobros: este mes, mes pasado, todo, y por tienda (de mayor a menor)
export function resumenCobros(cobros: Cobro[], hoy: string) {
  const mes = mesClave(hoy);
  const antes = mesAnterior(mes);
  let esteMes = 0, mesPasado = 0, total = 0;
  const porTienda = new Map<string, { nombre: string; slug: string | null; monto: number; veces: number; ultimo: string }>();
  for (const c of cobros) {
    const m = Number(c.monto);
    total += m;
    if (mesClave(c.fecha) === mes) esteMes += m;
    if (mesClave(c.fecha) === antes) mesPasado += m;
    const k = c.tienda_id ?? `borrada:${c.tienda_nombre}`;
    const a = porTienda.get(k) ?? { nombre: c.tienda_nombre, slug: c.slug, monto: 0, veces: 0, ultimo: c.fecha };
    a.monto += m;
    a.veces += 1;
    if (c.fecha > a.ultimo) a.ultimo = c.fecha;
    porTienda.set(k, a);
  }
  const redondear = (n: number) => Math.round(n * 100) / 100;
  return {
    esteMes: redondear(esteMes),
    mesPasado: redondear(mesPasado),
    total: redondear(total),
    porTienda: [...porTienda.values()].map((t) => ({ ...t, monto: redondear(t.monto) })).sort((a, b) => b.monto - a.monto),
  };
}

// Monto escrito por la persona ("25", "25.50", "25,5") → número válido o null
export function leerMonto(texto: string) {
  const limpio = texto.trim().replace(",", ".");
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(limpio)) return null;
  const n = Number(limpio);
  return n > 0 && n <= 100000 ? n : null;
}
