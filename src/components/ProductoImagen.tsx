import type { Forma } from "@/lib/tiendas";

// Dibujos simples cuando el producto aún no tiene foto.
const FORMAS: Record<Forma, string> = {
  polera: "M13 6L5 10 2 18l7 2 1-4v18h20V16l1 4 7-2-3-8-8-4q-7 5-14 0z",
  gorro: "M7 29q0-19 13-19t13 19zM5 29h30v5H5zM17 7a3 3 0 1 0 6 0a3 3 0 1 0-6 0z",
  chalina: "M11 4h9v26h4v6H11zM22 4h8v10h-8z",
  media: "M14 3h11v19l6 6q2 6-4 7l-11-2q-4-1-3-6z",
};

type Props = {
  forma: Forma;
  color: string;
  foto?: string;
  size?: number;
  /** Ocupa todo el ancho de la tarjeta desde pantallas medianas (catálogo en cuadrícula). */
  fluido?: boolean;
};

export default function ProductoImagen({ forma, color, foto, size = 72, fluido = false }: Props) {
  const clases = fluido
    ? "aspect-square w-full rounded-2xl sm:aspect-[5/4] sm:rounded-[20px]"
    : "rounded-xl";
  const estilo = fluido ? undefined : { width: size, height: size };

  if (foto) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={foto} alt="" loading="lazy" className={`shrink-0 bg-white object-cover ${clases}`} style={estilo} />
    );
  }
  return (
    <div className={`grid shrink-0 place-items-center ${clases}`} style={{ ...estilo, background: `${color}1f` }}>
      <svg viewBox="0 0 40 40" width="60%" height="60%" aria-hidden="true">
        <path d={FORMAS[forma]} fill={color} />
      </svg>
    </div>
  );
}
