import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { limiteMemoria, mismoOrigen } from "@/lib/api";
import { INACTIVIDAD_MS, venciaPorInactividad } from "@/components/CierreInactividad";
import { destinoSeguro } from "@/lib/texto";

const pedido = (h: Record<string, string>) => new NextRequest("https://pedidomayor.vercel.app/api/refrescar", { method: "POST", headers: h });

describe("seguridad", () => {
  it("solo acepta peticiones de nuestra propia página", () => {
    expect(mismoOrigen(pedido({ origin: "https://pedidomayor.vercel.app", "sec-fetch-site": "same-origin" }))).toBe(true);
    expect(mismoOrigen(pedido({}))).toBe(true); // sin cabeceras (curl, servidor): igual pide sesión
    expect(mismoOrigen(pedido({ origin: "https://malo.com" }))).toBe(false);
    expect(mismoOrigen(pedido({ "sec-fetch-site": "cross-site" }))).toBe(false);
    expect(mismoOrigen(pedido({ "sec-fetch-site": "same-site" }))).toBe(false);
  });

  it("el límite en memoria corta al pasarse", () => {
    const clave = `prueba:${Math.random()}`;
    expect([1, 2, 3].map(() => limiteMemoria(clave, 2, 60_000))).toEqual([true, true, false]);
  });

  it("cierra la sesión después de 12 horas sin uso", () => {
    const ahora = Date.now();
    expect(venciaPorInactividad(null, ahora)).toBe(false);
    expect(venciaPorInactividad(ahora - INACTIVIDAD_MS + 1000, ahora)).toBe(false);
    expect(venciaPorInactividad(ahora - INACTIVIDAD_MS - 1000, ahora)).toBe(true);
  });

  it("no redirige a otras páginas después de entrar", () => {
    expect(destinoSeguro("https://malo.com")).toBe("/panel");
    expect(destinoSeguro("//malo.com")).toBe("/panel");
    expect(destinoSeguro("/panel/pedidos")).toBe("/panel/pedidos");
  });
});
