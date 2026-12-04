import { describe, expect, it } from "vitest";
import { diasDePro, leerMonto, mesAnterior, proPorVencer, resumenCobros, textoVence, type Cobro } from "../src/lib/adminDatos";

const DIA = 86_400_000;
const ahora = Date.parse("2026-12-04T15:00:00Z");

describe("Pro por vencer", () => {
  it("cuenta los días que faltan", () => {
    expect(diasDePro({ plan: "pro", plan_hasta: new Date(ahora + 3 * DIA).toISOString() }, ahora)).toBe(3);
    expect(diasDePro({ plan: "pro", plan_hasta: null }, ahora)).toBeNull();
    expect(diasDePro({ plan: "gratis", plan_hasta: new Date(ahora + DIA).toISOString() }, ahora)).toBeNull();
  });
  it("avisa 7 días antes y hasta 7 días después de vencer", () => {
    const en = (d: number) => ({ plan: "pro", plan_hasta: new Date(ahora + d * DIA).toISOString() });
    expect(proPorVencer(en(5), ahora)).toBe(true);
    expect(proPorVencer(en(7), ahora)).toBe(true);
    expect(proPorVencer(en(8), ahora)).toBe(false);
    expect(proPorVencer(en(-3), ahora)).toBe(true);
    expect(proPorVencer(en(-8), ahora)).toBe(false);
    expect(proPorVencer({ plan: "pro", plan_hasta: null }, ahora)).toBe(false);
  });
  it("texto claro", () => {
    expect(textoVence(0)).toBe("Vence hoy");
    expect(textoVence(1)).toBe("Vence mañana");
    expect(textoVence(4)).toBe("Vence en 4 días");
    expect(textoVence(-1)).toBe("Venció ayer");
    expect(textoVence(-5)).toBe("Venció hace 5 días");
  });
});

describe("cobros", () => {
  const c = (fecha: string, monto: number, tienda: string | null = "t1", nombre = "Uno"): Cobro => ({
    id: Math.random(), tienda_id: tienda, tienda_nombre: nombre, slug: tienda ? "uno" : null, monto: String(monto), medio: "Yape", fecha, nota: null, creado: fecha,
  });
  it("suma este mes, el anterior y el total por tienda", () => {
    const r = resumenCobros([c("2026-12-02", 30), c("2026-11-15", 29.9), c("2026-11-01", 10, "t2", "Dos"), c("2026-10-05", 30)], "2026-12-04");
    expect(r.esteMes).toBe(30);
    expect(r.mesPasado).toBe(39.9);
    expect(r.total).toBe(99.9);
    expect(r.porTienda[0]).toMatchObject({ nombre: "Uno", monto: 89.9, veces: 3, ultimo: "2026-12-02" });
    expect(r.porTienda[1]).toMatchObject({ nombre: "Dos", monto: 10, veces: 1 });
  });
  it("enero mira diciembre del año anterior", () => {
    expect(mesAnterior("2027-01")).toBe("2026-12");
    expect(resumenCobros([c("2026-12-20", 15)], "2027-01-03").mesPasado).toBe(15);
  });
  it("lee montos escritos a mano", () => {
    expect(leerMonto("30")).toBe(30);
    expect(leerMonto(" 29,90 ")).toBe(29.9);
    expect(leerMonto("0")).toBeNull();
    expect(leerMonto("-5")).toBeNull();
    expect(leerMonto("12.345")).toBeNull();
    expect(leerMonto("abc")).toBeNull();
    expect(leerMonto("200000")).toBeNull();
  });
});
