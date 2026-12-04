import { describe, expect, it } from "vitest";
import { ajustarAlStock, calcularLineas, linkWhatsApp, mensajeWhatsApp, validarCliente, type DatosEnvio } from "@/lib/pedido";
import { producto, tienda } from "./ayuda";

const envio: DatosEnvio = { nombre: "  Ana   Quispe ", dni: "12345678", celular: "987 654 321", ciudad: "Arequipa", agencia: "Shalom", pago: "Yape" };

describe("datos del cliente", () => {
  it("acepta datos correctos", () => {
    expect(validarCliente(envio)).toEqual({});
  });
  it("pide nombre y apellido", () => {
    expect(validarCliente({ ...envio, nombre: "Ana" }).nombre).toBeDefined();
  });
  it("revisa DNI de 8 dígitos y celular que empieza con 9", () => {
    const e = validarCliente({ ...envio, dni: "1234567", celular: "887654321" });
    expect(e.dni).toBeDefined();
    expect(e.celular).toBeDefined();
  });
});

describe("mensaje de WhatsApp", () => {
  const t = tienda([producto()]);
  const texto = mensajeWhatsApp(t, calcularLineas(t, { p1: 12 }), envio, "AB12");

  it("incluye el pedido, el total y los datos de envío limpios", () => {
    expect(texto).toContain("Hola Tienda Prueba, quiero hacer este pedido (N.° AB12):");
    expect(texto).toContain("• 12 × Polera a S/ 12.00 (por mayor) = S/ 144.00");
    expect(texto).toContain("Total: S/ 144.00");
    expect(texto).toContain("Nombre y apellido: Ana Quispe");
    expect(texto).toContain("Celular: 987 654 321");
    expect(texto).toContain("Envío a: Arequipa por Shalom");
  });
  it("arma el enlace a wa.me con el texto codificado", () => {
    expect(linkWhatsApp("51999999999", "Hola & chau")).toBe("https://wa.me/51999999999?text=Hola%20%26%20chau");
  });
});

describe("carrito guardado en el celular", () => {
  const t = tienda([
    producto({ id: "a", stock: 0 }),
    producto({ id: "b", stock: 5 }),
    producto({ id: "c" }),
    producto({ id: "d", variantes: [{ id: "m", talla: "M", stock: 2 }, { id: "l", talla: "L", stock: 0 }] }),
  ]);
  it("quita lo agotado y no deja más de lo que hay", () => {
    expect(ajustarAlStock(t, { a: 12, b: 12, c: 7, "d~m": 6, "d~l": 3, d: 4, x: 2, "d~z": 1 })).toEqual({ b: 5, c: 7, "d~m": 2 });
  });
});
