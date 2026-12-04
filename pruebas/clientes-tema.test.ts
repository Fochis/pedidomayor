import { describe, expect, it } from "vitest";
import { agruparClientes, esFrecuente, type PedidoCliente } from "@/lib/clientes";
import { armarTema, contraste, revisarTema, TEMA_BASE } from "@/lib/tema";

const pedido = (p: Partial<PedidoCliente>): PedidoCliente => ({
  codigo: "A", cliente_nombre: "Ana", cliente_celular: "987654321", ciudad: "Puno", total: "100", unidades: 10, estado: "pagado", creado: "2026-11-01T10:00:00Z", ...p,
});

describe("clientes", () => {
  it("junta pedidos por celular y usa los datos del más reciente", () => {
    const lista = agruparClientes([
      pedido({ codigo: "1" }),
      pedido({ codigo: "2", cliente_celular: "987 654 321", cliente_nombre: "Ana María", ciudad: "Cusco", creado: "2026-11-20T10:00:00Z", total: 50, estado: "entregado" }),
      pedido({ codigo: "3", estado: "nuevo", creado: "2026-11-10T10:00:00Z" }),
      pedido({ codigo: "4", estado: "cancelado" }),
      pedido({ codigo: "5", cliente_celular: "912345678", cliente_nombre: "Luis" }),
    ]);
    expect(lista).toHaveLength(2);
    const ana = lista.find((c) => c.celular === "987654321")!;
    expect(ana).toMatchObject({ nombre: "Ana María", ciudad: "Cusco", compras: 2, gastado: 150, unidades: 20, porConfirmar: 1, ultimo: "2026-11-20T10:00:00Z" });
    expect(esFrecuente(ana)).toBe(false);
  });
});

describe("colores de la tienda", () => {
  it("el tema base se lee bien", () => {
    expect(revisarTema(TEMA_BASE)).toEqual([]);
    expect(contraste("#000000", "#ffffff")).toBeCloseTo(21);
  });
  it("cambia los colores ilegibles o inválidos por los de base", () => {
    const t = armarTema({ principal: "#ffff00", acento: "no-es-color", fondo: "#FBF7F2", cabecera: "solido" });
    expect(t.principal).toBe(TEMA_BASE.principal);
    expect(t.acento).toBe(TEMA_BASE.acento);
    expect(t.fondo).toBe("#fbf7f2");
    expect(t.cabecera).toBe("solido");
  });
});
