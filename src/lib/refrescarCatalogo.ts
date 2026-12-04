// Pide que el catálogo público muestre ya los cambios recién guardados (si falla, igual se
// actualiza solo en menos de un minuto).
export function refrescarCatalogo(slug?: string) {
  fetch("/api/refrescar", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(slug ? { slug } : {}),
  }).catch(() => {});
}
