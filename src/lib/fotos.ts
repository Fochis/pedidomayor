// Achica la foto del celular (pueden pesar 5 MB) para que el catálogo cargue rápido.
export async function comprimirFoto(archivo: File, lado = 1000): Promise<Blob> {
  const imagen = await createImageBitmap(archivo);
  const escala = Math.min(1, lado / Math.max(imagen.width, imagen.height));
  const lienzo = document.createElement("canvas");
  lienzo.width = Math.round(imagen.width * escala);
  lienzo.height = Math.round(imagen.height * escala);
  lienzo.getContext("2d")!.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
  return new Promise((ok, mal) => lienzo.toBlob((b) => (b ? ok(b) : mal(new Error("foto"))), "image/jpeg", 0.85));
}

// Ruta dentro del almacenamiento "fotos" a partir de la dirección pública
export function rutaDeFoto(url: string | null) {
  if (!url) return null;
  const marca = "/storage/v1/object/public/fotos/";
  const i = url.indexOf(marca);
  return i >= 0 ? decodeURIComponent(url.slice(i + marca.length)) : null;
}
