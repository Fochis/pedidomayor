import type { SupabaseClient } from "@supabase/supabase-js";

// Verificación en dos pasos (fase 30): contraseña + código de 6 dígitos de una app del celular
// (Google Authenticator, Microsoft Authenticator, Authy…). Usa el MFA "TOTP" de Supabase, gratis.

// Deja solo números y como máximo 6 (los celulares a veces pegan el código con espacios)
export const limpiarCodigo = (texto: string) => texto.replace(/\D/g, "").slice(0, 6);
export const codigoCompleto = (texto: string) => /^\d{6}$/.test(texto);

// La app de códigos que ya está activa (o null si la persona no usa dos pasos)
export async function factorActivo(supabase: SupabaseClient) {
  const { data } = await supabase.auth.mfa.listFactors();
  return data?.totp.find((f) => f.status === "verified") ?? null;
}

// ¿Esta sesión todavía tiene que escribir el código? (entró solo con la contraseña)
export async function faltaCodigo(supabase: SupabaseClient) {
  const { data } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  return data?.nextLevel === "aal2" && data.currentLevel !== "aal2";
}

// Escribe el código y sube la sesión a "verificada". Devuelve un mensaje de error o null.
export async function verificarCodigo(supabase: SupabaseClient, codigo: string) {
  if (!codigoCompleto(codigo)) return "Escribe los 6 números de tu app.";
  const factor = await factorActivo(supabase);
  if (!factor) return null; // no tiene dos pasos: no hay nada que verificar
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code: codigo });
  if (!error) return null;
  if (/rate|too many/i.test(error.message)) return "Demasiados intentos. Espera unos minutos.";
  return "El código no es correcto o ya cambió. Mira tu app y escribe el que aparece ahora.";
}

// Borra activaciones que quedaron a medias (se empezó y no se escribió el código)
export async function limpiarPendientes(supabase: SupabaseClient) {
  const { data } = await supabase.auth.mfa.listFactors();
  for (const f of data?.all ?? []) {
    if (f.status !== "verified") await supabase.auth.mfa.unenroll({ factorId: f.id });
  }
}
