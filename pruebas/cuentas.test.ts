import { describe, expect, it } from "vitest";
import { evaluarClave, normalizarCorreo } from "@/lib/seguridad";
import { planDe, PLANES } from "@/lib/planes";
import { aSlug, SLUGS_RESERVADOS } from "@/lib/db";
import { destinoSeguro, nombreCorto } from "@/lib/texto";

describe("contraseñas", () => {
  it("rechaza cortas, sin números, comunes o con el correo", () => {
    expect(evaluarClave("abc1").errores.length).toBeGreaterThan(0);
    expect(evaluarClave("solamenteletras").errores).toContain("Mezcla letras y números.");
    expect(evaluarClave("password1").errores).toContain("Es una contraseña muy común. Elige otra.");
    expect(evaluarClave("mariaflores2026", "mariaflores@gmail.com").errores).toContain("No uses tu correo dentro de la contraseña.");
  });
  it("acepta una buena", () => {
    const r = evaluarClave("Chompa-Alpaca-77");
    expect(r.errores).toEqual([]);
    expect(r.puntos).toBeGreaterThanOrEqual(3);
  });
  it("normaliza el correo", () => {
    expect(normalizarCorreo("  Ana@Gmail.COM ")).toBe("ana@gmail.com");
  });
});

describe("planes", () => {
  const ahora = Date.parse("2026-12-04T12:00:00Z");
  it("Pro vigente, sin fecha o vencido", () => {
    expect(planDe({ plan: "pro", plan_hasta: null }, ahora)).toBe("pro");
    expect(planDe({ plan: "pro", plan_hasta: "2027-01-01T00:00:00Z" }, ahora)).toBe("pro");
    expect(planDe({ plan: "pro", plan_hasta: "2026-12-01T00:00:00Z" }, ahora)).toBe("gratis");
    expect(planDe({ plan: "gratis" }, ahora)).toBe("gratis");
    expect(planDe({}, ahora)).toBe("gratis");
  });
  it("los límites coinciden con la base de datos (fase15.sql)", () => {
    expect(PLANES.gratis.productos).toBe(30);
    expect(PLANES.pro.productos).toBe(2000);
  });
});

describe("links de tienda", () => {
  it("convierte el nombre en un link limpio", () => {
    expect(aSlug("  Textiles Andinos Ñuñoa!! ")).toBe("textiles-andinos-nunoa");
    expect(aSlug("Moda & Más")).toBe("moda-mas");
    expect(aSlug("x".repeat(60))).toHaveLength(40);
  });
  it("reserva las páginas de la app", () => {
    for (const s of ["panel", "admin", "unirse", "entrar", "api", "fotos"]) expect(SLUGS_RESERVADOS).toContain(s);
  });
});

describe("volver después de entrar", () => {
  it("solo acepta rutas internas", () => {
    expect(destinoSeguro("/unirse/abc123")).toBe("/unirse/abc123");
    expect(destinoSeguro("/panel/equipo")).toBe("/panel/equipo");
    for (const malo of [undefined, "", "//evil.com", "https://evil.com", "/\\evil.com", "/a?b=1", "javascript:alert(1)"])
      expect(destinoSeguro(malo)).toBe("/panel");
  });
});

describe("nombre del ícono", () => {
  it("corta por palabras hasta 15 letras", () => {
    expect(nombreCorto("Textil")).toBe("Textil");
    expect(nombreCorto("Textiles Andinos del Sur")).toBe("Textiles");
    expect(nombreCorto("Moda Bella Juliaca")).toBe("Moda Bella");
    expect(nombreCorto("Superlarguísimonombre")).toBe("Superlarguísimo");
  });
});

describe("registro de errores", () => {
  it("ignora el ruido y guarda lo importante", async () => {
    const { ignorarError } = await import("@/lib/errores");
    expect(ignorarError("ResizeObserver loop completed with undelivered notifications.")).toBe(true);
    expect(ignorarError("Script error.")).toBe(true);
    expect(ignorarError("x", "at chrome-extension://abc/inject.js")).toBe(true);
    expect(ignorarError("NEXT_REDIRECT")).toBe(true);
    expect(ignorarError("   ")).toBe(true);
    expect(ignorarError("Cannot read properties of undefined (reading 'precio')")).toBe(false);
  });
});
