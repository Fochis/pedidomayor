import { describe, expect, it } from "vitest";
import { codigoCompleto, limpiarCodigo } from "@/lib/dosPasos";
import { destinoSeguro } from "@/lib/texto";

describe("verificación en dos pasos", () => {
  it("deja solo los 6 números del código", () => {
    expect(limpiarCodigo("123 456")).toBe("123456");
    expect(limpiarCodigo(" 12-34-56 ")).toBe("123456");
    expect(limpiarCodigo("1234567")).toBe("123456");
    expect(limpiarCodigo("abc")).toBe("");
  });
  it("solo acepta códigos completos", () => {
    expect(codigoCompleto("123456")).toBe(true);
    expect(codigoCompleto("12345")).toBe(false);
    expect(codigoCompleto("12345a")).toBe(false);
    expect(codigoCompleto("")).toBe(false);
  });
  it("después del código solo vuelve a páginas propias", () => {
    expect(destinoSeguro("/admin/cobros")).toBe("/admin/cobros");
    expect(destinoSeguro("/nueva-clave")).toBe("/nueva-clave");
    expect(destinoSeguro("//otra-web.com")).toBe("/panel");
    expect(destinoSeguro("https://otra-web.com")).toBe("/panel");
  });
});
