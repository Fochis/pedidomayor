import { describe, expect, it } from "vitest";
import { estadoAhora, hora12, leerUbicacion, resumirSemana, semanaValida, type Semana } from "@/lib/horario";

const lv = { abre: "08:00", cierra: "22:00" };
const sab = { abre: "09:00", cierra: "14:00" };
const semana: Semana = [lv, lv, lv, lv, lv, sab, null];

// 2026-12-07 es lunes. Hora de Lima = UTC − 5.
const lima = (dia: number, hora: string) => new Date(`2026-12-${String(7 + dia).padStart(2, "0")}T${hora}:00-05:00`);

describe("horario", () => {
  it("escribe horas de 12", () => {
    expect(hora12("08:00")).toBe("8 a. m.");
    expect(hora12("13:30")).toBe("1:30 p. m.");
    expect(hora12("00:00")).toBe("12 a. m.");
    expect(hora12("12:00")).toBe("12 p. m.");
  });

  it("junta los días con el mismo horario", () => {
    expect(resumirSemana(semana)).toBe("Lun a Vie 8 a. m. – 10 p. m. · Sáb 9 a. m. – 2 p. m.");
    expect(resumirSemana([lv, lv, null, null, null, null, null])).toBe("Lun y Mar 8 a. m. – 10 p. m.");
    expect(resumirSemana([null, null, null, null, null, null, null])).toBe("Cerrado");
  });

  it("valida la semana", () => {
    expect(semanaValida(semana)).toBe(true);
    expect(semanaValida([lv])).toBe(false);
    expect(semanaValida([{ abre: "10:00", cierra: "08:00" }, null, null, null, null, null, null])).toBe(false);
  });

  it("dice si está abierto según la hora de Lima", () => {
    expect(estadoAhora(semana, lima(0, "10:00"))).toEqual({ abierto: true, texto: "Abierto ahora · hasta las 10 p. m." });
    expect(estadoAhora(semana, lima(0, "07:00")).texto).toBe("Cerrado · abre hoy a las 8 a. m.");
    expect(estadoAhora(semana, lima(5, "15:00")).texto).toBe("Cerrado · abre el lunes a las 8 a. m.");
    expect(estadoAhora(semana, lima(4, "23:00")).texto).toBe("Cerrado · abre mañana a las 9 a. m.");
  });
});

describe("ubicación", () => {
  it("lee coordenadas y links de Google Maps", () => {
    expect(leerUbicacion("-15.4997, -70.1333")).toEqual({ lat: -15.4997, lng: -70.1333 });
    expect(leerUbicacion("https://www.google.com/maps/place/Plaza/@-12.046374,-77.042793,17z")).toEqual({ lat: -12.046374, lng: -77.042793 });
    expect(leerUbicacion("https://maps.google.com/?q=-16.398803,-71.536883")).toEqual({ lat: -16.398803, lng: -71.536883 });
  });

  it("rechaza lo que no es un punto en el Perú", () => {
    expect(leerUbicacion("hola")).toBeNull();
    expect(leerUbicacion("40.4168, -3.7038")).toBeNull(); // Madrid
  });
});
