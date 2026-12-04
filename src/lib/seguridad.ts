// Reglas de seguridad para contraseñas e intentos de inicio de sesión.

const COMUNES = [
  "12345678", "123456789", "1234567890", "87654321", "11111111", "00000000", "12341234",
  "password", "password1", "contraseña", "contrasena", "qwerty123", "qwertyui", "abc12345",
  "iloveyou", "peru1234", "peru2024", "peru2025", "peru2026", "pedidomayor", "admin123", "welcome1",
];

export type EvaluacionClave = { puntos: 0 | 1 | 2 | 3 | 4; texto: string; errores: string[] };

// Evalúa una contraseña nueva. `errores` vacío = se puede usar.
export function evaluarClave(clave: string, correo = ""): EvaluacionClave {
  const errores: string[] = [];
  const minus = clave.toLowerCase();
  const usuario = correo.split("@")[0]?.toLowerCase() ?? "";
  if (clave.length < 8) errores.push("Usa al menos 8 caracteres.");
  if (!/[a-zA-ZñÑáéíóúÁÉÍÓÚ]/.test(clave) || !/\d/.test(clave)) errores.push("Mezcla letras y números.");
  if (COMUNES.includes(minus) || /^(.)\1+$/.test(clave)) errores.push("Es una contraseña muy común. Elige otra.");
  if (usuario.length >= 4 && minus.includes(usuario)) errores.push("No uses tu correo dentro de la contraseña.");
  if (clave.length > 72) errores.push("Usa como máximo 72 caracteres.");

  let p = 0;
  if (clave.length >= 8) p++;
  if (clave.length >= 12) p++;
  if (/[a-z]/.test(clave) && /[A-Z]/.test(clave)) p++;
  if (/\d/.test(clave) && /[^a-zA-Z0-9]/.test(clave)) p++;
  const puntos = (errores.length ? Math.min(p, 1) : Math.max(p, 2)) as EvaluacionClave["puntos"];
  const texto = ["Muy débil", "Débil", "Aceptable", "Buena", "Muy segura"][puntos];
  return { puntos, texto, errores };
}

// Límite de intentos en este navegador: tras 5 fallos se espera 30 s, luego 60 s, 120 s… (máx. 15 min).
// La protección principal está en Supabase (límites por IP); esto evita intentos seguidos desde la página.
const CLAVE = "pedidomayor:intentos";
type Registro = { fallos: number; bloqueadoHasta: number };

function leer(): Registro {
  try {
    return { fallos: 0, bloqueadoHasta: 0, ...JSON.parse(localStorage.getItem(CLAVE) ?? "{}") };
  } catch {
    return { fallos: 0, bloqueadoHasta: 0 };
  }
}

export function segundosBloqueado() {
  return Math.max(0, Math.ceil((leer().bloqueadoHasta - Date.now()) / 1000));
}

export function registrarFallo() {
  const r = leer();
  r.fallos += 1;
  if (r.fallos >= 5) {
    const espera = Math.min(30 * 2 ** (r.fallos - 5), 900);
    r.bloqueadoHasta = Date.now() + espera * 1000;
  }
  localStorage.setItem(CLAVE, JSON.stringify(r));
  return r.fallos;
}

export function limpiarFallos() {
  localStorage.removeItem(CLAVE);
}

export const normalizarCorreo = (c: string) => c.trim().toLowerCase();
