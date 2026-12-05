import { describe, expect, it } from "vitest";
import { pasosDelPedido } from "@/lib/seguimiento";

describe("pasosDelPedido (fase 34)", () => {
  it("un pedido nuevo tiene solo el primer paso hecho", () => {
    const pasos = pasosDelPedido({ estado: "nuevo", agencia: "Shalom", tiene_comprobante: false });
    expect(pasos).toHaveLength(4);
    expect(pasos.map((p) => p.hecho)).toEqual([true, false, false, false]);
    expect(pasos[0].actual).toBe(true);
  });

  it("con comprobante avisa que la tienda lo está revisando", () => {
    const pasos = pasosDelPedido({ estado: "nuevo", agencia: "Shalom", tiene_comprobante: true });
    expect(pasos[0].detalle).toContain("comprobante");
  });

  it("un pedido enviado marca tres pasos y nombra la agencia", () => {
    const pasos = pasosDelPedido({ estado: "enviado", agencia: "Shalom", tiene_comprobante: true });
    expect(pasos.filter((p) => p.hecho)).toHaveLength(3);
    expect(pasos.findIndex((p) => p.actual)).toBe(2);
    expect(pasos[2].detalle).toContain("Shalom");
  });

  it("un pedido cancelado no tiene pasos", () => {
    expect(pasosDelPedido({ estado: "cancelado", agencia: "Shalom", tiene_comprobante: false })).toEqual([]);
  });
});
