import { describe, expect, it } from "vitest";
import { avisoEscala, calcularLineas, claveCarrito, escalasDe, precioUnitario, siguienteEscala, totales, unidadesProducto } from "@/lib/pedido";
import { producto, tienda } from "./ayuda";

const conEscalas = producto({ escalas: [{ desde: 100, precio: 10 }, { desde: 50, precio: 11 }] });

describe("precio por unidad", () => {
  it("usa el precio por menor si lleva poco", () => {
    expect(precioUnitario(producto(), 1)).toBe(18);
    expect(precioUnitario(producto(), 11)).toBe(18);
  });
  it("aplica el precio por mayor desde el mínimo", () => {
    expect(precioUnitario(producto(), 12)).toBe(12);
    expect(precioUnitario(producto(), 40)).toBe(12);
  });
  it("aplica la escala más baja que alcanza (aunque estén desordenadas)", () => {
    expect(escalasDe(conEscalas).map((e) => e.desde)).toEqual([12, 50, 100]);
    expect(precioUnitario(conEscalas, 49)).toBe(12);
    expect(precioUnitario(conEscalas, 50)).toBe(11);
    expect(precioUnitario(conEscalas, 250)).toBe(10);
  });
  it("dice cuánto falta para el siguiente precio", () => {
    expect(siguienteEscala(conEscalas, 20)).toEqual({ desde: 50, precio: 11 });
    expect(siguienteEscala(conEscalas, 100)).toBeUndefined();
    expect(avisoEscala(producto(), 7).texto).toBe("Faltan 5 para precio por mayor");
    expect(avisoEscala(conEscalas, 20).texto).toBe("✓ S/ 12.00 c/u · faltan 30 para S/ 11.00");
    expect(avisoEscala(conEscalas, 120).texto).toBe("✓ Mejor precio: S/ 10.00 c/u");
    expect(avisoEscala(producto(), 12).texto).toBe("✓ Precio por mayor aplicado");
  });
});

describe("carrito", () => {
  const conTallas = producto({ variantes: [{ id: "s", talla: "S" }, { id: "m", talla: "M" }] });

  it("suma todas las tallas para el precio por mayor", () => {
    const carrito = { [claveCarrito("p1", "s")]: 6, [claveCarrito("p1", "m")]: 6 };
    expect(unidadesProducto(conTallas, carrito)).toBe(12);
    const lineas = calcularLineas(tienda([conTallas]), carrito);
    expect(lineas).toHaveLength(2);
    expect(lineas.every((l) => l.precioUnitario === 12 && l.esMayor)).toBe(true);
    expect(totales(lineas)).toEqual({ unidades: 12, total: 144, ahorro: 72 });
  });
  it("ignora productos sin unidades", () => {
    expect(calcularLineas(tienda([producto()]), { p1: 0 })).toEqual([]);
  });
  it("calcula 50 unidades con escalas (S/ 11 → S/ 550)", () => {
    const { total } = totales(calcularLineas(tienda([conEscalas]), { p1: 50 }));
    expect(total).toBe(550);
  });
});
