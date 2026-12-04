// Pequeñas utilidades de texto y enlaces (con pruebas en pruebas/texto.test.ts)

// Ruta interna segura para volver después de entrar (?siguiente=). Cualquier otra cosa va al panel.
export const destinoSeguro = (s?: string) => (s && /^\/(?!\/)[\w\-/]*$/.test(s) ? s : "/panel");

// Nombre corto para debajo del ícono de la app: palabras completas hasta 15 letras
export function nombreCorto(nombre: string) {
  if (nombre.length <= 15) return nombre;
  let corto = "";
  for (const p of nombre.split(/\s+/)) {
    if ((corto ? corto.length + 1 : 0) + p.length > 15) break;
    corto = corto ? `${corto} ${p}` : p;
  }
  return corto || nombre.slice(0, 15);
}
