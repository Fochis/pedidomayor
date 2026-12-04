"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { crearClienteNavegador } from "@/lib/supabase/cliente";
import { aProducto, type FilaProducto, type FilaTienda } from "@/lib/db";
import { soles } from "@/lib/pedido";
import { comprimirFoto, rutaDeFoto } from "@/lib/fotos";
import { numero, solesCorto } from "@/lib/formato";
import ProductoImagen from "@/components/ProductoImagen";
import Aviso, { useAviso } from "../Aviso";
import { EtiquetaStock, nivelStock } from "../etiquetas";

type Props = { tienda: FilaTienda; productos: FilaProducto[]; usuarioId: string };

type Borrador = {
  id?: string;
  nombre: string;
  categoria: string;
  precioMenor: string;
  precioMayor: string;
  minimoMayor: string;
  stock: string;
  stockMinimo: string;
  fotoUrl: string | null;
};

type Filtro = "todos" | "bajo" | "agotado" | "oculto";

const VACIO: Borrador = { nombre: "", categoria: "", precioMenor: "", precioMayor: "", minimoMayor: "12", stock: "", stockMinimo: "6", fotoUrl: null };

export default function GestionProductos({ tienda, productos, usuarioId }: Props) {
  const router = useRouter();
  const supabase = crearClienteNavegador();
  const [borrador, setBorrador] = useState<Borrador | null>(null);
  const [archivo, setArchivo] = useState<File | null>(null);
  const [vistaFoto, setVistaFoto] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [categoria, setCategoria] = useState("");
  const [filtro, setFiltro] = useState<Filtro>("todos");
  const { aviso, mostrar } = useAviso();

  useEffect(() => {
    if (!archivo) return setVistaFoto(null);
    const url = URL.createObjectURL(archivo);
    setVistaFoto(url);
    return () => URL.revokeObjectURL(url);
  }, [archivo]);

  const categorias = useMemo(() => Array.from(new Set(productos.map((p) => p.categoria))).sort(), [productos]);
  const conStock = productos.filter((p) => p.stock !== null);
  const unidades = conStock.reduce((s, p) => s + (p.stock ?? 0), 0);
  const valor = conStock.reduce((s, p) => s + (p.stock ?? 0) * Number(p.precio_mayor), 0);
  const bajos = productos.filter((p) => nivelStock(p) === "bajo").length;
  const agotados = productos.filter((p) => nivelStock(p) === "agotado").length;

  const visibles = productos.filter((p) => {
    if (categoria && p.categoria !== categoria) return false;
    if (busqueda && !p.nombre.toLowerCase().includes(busqueda.toLowerCase())) return false;
    if (filtro === "bajo") return nivelStock(p) === "bajo";
    if (filtro === "agotado") return nivelStock(p) === "agotado";
    if (filtro === "oculto") return !p.activo;
    return true;
  });

  function abrirFormulario(p?: FilaProducto) {
    setError("");
    setArchivo(null);
    setBorrador(
      p
        ? {
            id: p.id,
            nombre: p.nombre,
            categoria: p.categoria,
            precioMenor: String(Number(p.precio_menor)),
            precioMayor: String(Number(p.precio_mayor)),
            minimoMayor: String(p.minimo_mayor),
            stock: p.stock === null ? "" : String(p.stock),
            stockMinimo: String(p.stock_minimo),
            fotoUrl: p.foto_url,
          }
        : { ...VACIO, categoria: categoria || categorias[0] || "" },
    );
  }

  async function guardarProducto(e: React.FormEvent) {
    e.preventDefault();
    if (!borrador) return;
    setError("");
    const menor = Number(borrador.precioMenor.replace(",", "."));
    const mayor = Number(borrador.precioMayor.replace(",", "."));
    const minimo = Math.round(Number(borrador.minimoMayor));
    const stock = borrador.stock.trim() === "" ? null : Math.round(Number(borrador.stock));
    const stockMinimo = Math.round(Number(borrador.stockMinimo || 0));
    if (!(menor > 0) || !(mayor > 0)) return setError("Escribe los dos precios (mayores que 0).");
    if (mayor > menor) return setError("El precio por mayor debe ser igual o menor que el precio por menor.");
    if (!(minimo >= 2)) return setError("La cantidad para precio por mayor debe ser 2 o más.");
    if (stock !== null && !(stock >= 0)) return setError("El stock debe ser 0 o más (o déjalo vacío).");

    setGuardando(true);
    let fotoUrl = borrador.fotoUrl;
    if (archivo) {
      let foto: Blob;
      try {
        foto = await comprimirFoto(archivo);
      } catch {
        setGuardando(false);
        return setError("No pudimos leer esa foto. Prueba con una foto JPG o PNG.");
      }
      const ruta = `${usuarioId}/${crypto.randomUUID()}.jpg`;
      const subida = await supabase.storage.from("fotos").upload(ruta, foto, { contentType: "image/jpeg" });
      if (subida.error) {
        setGuardando(false);
        return setError("No se pudo subir la foto. Revisa tu internet e inténtalo otra vez.");
      }
      fotoUrl = supabase.storage.from("fotos").getPublicUrl(ruta).data.publicUrl;
    }

    const datos = {
      nombre: borrador.nombre.trim(),
      categoria: borrador.categoria.trim() || "General",
      precio_menor: menor,
      precio_mayor: mayor,
      minimo_mayor: minimo,
      stock,
      stock_minimo: stockMinimo,
      foto_url: fotoUrl,
    };
    const { error } = borrador.id
      ? await supabase.from("productos").update(datos).eq("id", borrador.id)
      : await supabase.from("productos").insert({ ...datos, tienda_id: tienda.id });
    setGuardando(false);
    if (error) return setError("No se pudo guardar. Revisa los datos e inténtalo otra vez.");

    const anterior = rutaDeFoto(borrador.fotoUrl);
    if (archivo && anterior) await supabase.storage.from("fotos").remove([anterior]);

    setBorrador(null);
    mostrar(borrador.id ? "Producto actualizado ✅" : "Producto agregado ✅");
    router.refresh();
  }

  async function ajustarStock(p: FilaProducto, nuevo: number) {
    const valor = Math.max(0, nuevo);
    const { error } = await supabase.from("productos").update({ stock: valor }).eq("id", p.id);
    if (error) return mostrar("No se pudo cambiar el stock");
    router.refresh();
  }

  async function cambiarVisible(p: FilaProducto) {
    const { error } = await supabase.from("productos").update({ activo: !p.activo }).eq("id", p.id);
    if (!error) {
      mostrar(p.activo ? "Producto oculto del catálogo" : "Producto visible en el catálogo");
      router.refresh();
    }
  }

  async function eliminar(p: FilaProducto) {
    if (!confirm(`¿Eliminar «${p.nombre}»? No se puede deshacer.`)) return;
    const { error } = await supabase.from("productos").delete().eq("id", p.id);
    if (error) return mostrar("No se pudo eliminar");
    const ruta = rutaDeFoto(p.foto_url);
    if (ruta) await supabase.storage.from("fotos").remove([ruta]);
    mostrar("Producto eliminado");
    router.refresh();
  }

  const FILTROS: [Filtro, string, number][] = [
    ["todos", "Todos", productos.length],
    ["bajo", "Stock bajo", bajos],
    ["agotado", "Agotados", agotados],
    ["oculto", "Ocultos", productos.filter((p) => !p.activo).length],
  ];

  return (
    <div className="contenedor space-y-6 py-6 lg:py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-suave">Almacén</p>
          <h1 className="font-display text-2xl font-extrabold sm:text-3xl">Productos y stock</h1>
        </div>
        <button className="btn-principal" onClick={() => abrirFormulario()}>+ Agregar producto</button>
      </div>

      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ["Productos", numero(productos.length), `${categorias.length} categorías`],
          ["Unidades en almacén", numero(unidades), `${conStock.length} con control de stock`],
          ["Valor del inventario", solesCorto(Math.round(valor)), "a precio por mayor"],
          ["Por reponer", numero(bajos + agotados), `${agotados} agotados · ${bajos} con stock bajo`],
        ].map(([t, v, d], i) => (
          <div key={t} className={`tarjeta ${i === 3 && bajos + agotados > 0 ? "ring-2 ring-corn" : ""}`}>
            <dt className="text-xs font-semibold text-suave sm:text-sm">{t}</dt>
            <dd className="mt-1 font-display text-2xl font-extrabold sm:text-3xl">{v}</dd>
            <dd className="mt-0.5 text-xs text-suave">{d}</dd>
          </div>
        ))}
      </dl>

      <div className="tarjeta space-y-3">
        <div className="flex flex-col gap-3 md:flex-row">
          <input
            type="search"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar producto…"
            aria-label="Buscar producto"
            className="h-11 w-full rounded-xl border border-linea bg-white px-3 md:flex-1"
          />
          <select value={categoria} onChange={(e) => setCategoria(e.target.value)} aria-label="Categoría" className="h-11 rounded-xl border border-linea bg-white px-3 md:w-60">
            <option value="">Todas las categorías</option>
            {categorias.map((c) => <option key={c}>{c}</option>)}
          </select>
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar">
          {FILTROS.map(([valor, texto, n]) => (
            <button
              key={valor}
              onClick={() => setFiltro(valor)}
              aria-pressed={filtro === valor}
              className={`h-9 rounded-full border px-3 text-sm font-semibold ${filtro === valor ? "border-mag bg-mag text-white" : "border-linea bg-white text-ink"}`}
            >
              {texto} <span className="opacity-70">{n}</span>
            </button>
          ))}
        </div>
      </div>

      {productos.length === 0 ? (
        <div className="tarjeta py-10 text-center">
          <p className="text-4xl" aria-hidden="true">📦</p>
          <p className="mt-2 font-semibold">Aún no tienes productos</p>
          <p className="mt-1 text-sm text-suave">Agrega el primero con su foto, precios y cuántas unidades tienes.</p>
          <button className="btn-principal mt-4" onClick={() => abrirFormulario()}>Agregar mi primer producto</button>
        </div>
      ) : visibles.length === 0 ? (
        <p className="tarjeta py-8 text-center text-suave">Ningún producto coincide con la búsqueda.</p>
      ) : (
        <div className="overflow-hidden rounded-2xl bg-white shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="hidden bg-crema text-xs uppercase tracking-wide text-suave lg:table-header-group">
              <tr>
                <th className="px-4 py-3 font-semibold">Producto</th>
                <th className="px-4 py-3 font-semibold">Precios</th>
                <th className="px-4 py-3 font-semibold">Stock</th>
                <th className="px-4 py-3 text-right font-semibold">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-linea">
              {visibles.map((fila) => {
                const i = productos.indexOf(fila);
                const p = aProducto(fila, i);
                return (
                  <tr key={fila.id} className={`grid grid-cols-[64px_1fr] gap-x-3 gap-y-2 p-4 lg:table-row lg:p-0 ${fila.activo ? "" : "bg-crema/60"}`}>
                    <td className="row-span-3 lg:px-4 lg:py-3">
                      <div className="flex items-center gap-3">
                        <div className={fila.activo ? "" : "opacity-50"}>
                          <ProductoImagen forma={p.forma} color={p.color} foto={p.fotoUrl} size={56} />
                        </div>
                        <div className="hidden min-w-0 lg:block">
                          <p className="truncate font-semibold">{p.nombre}</p>
                          <p className="text-xs text-suave">{p.categoria}{!fila.activo && " · Oculto"}</p>
                        </div>
                      </div>
                    </td>
                    <td className="min-w-0 lg:hidden">
                      <p className="truncate font-semibold">{p.nombre}</p>
                      <p className="text-xs text-suave">{p.categoria}{!fila.activo && " · Oculto"}</p>
                    </td>
                    <td className="lg:px-4 lg:py-3">
                      <span>{soles(p.precioMenor)}</span>
                      <span className="text-suave"> · </span>
                      <b className="text-verde">{soles(p.precioMayor)}</b>
                      <span className="text-xs text-suave"> desde {p.minimoMayor}</span>
                    </td>
                    <td className="lg:px-4 lg:py-3">
                      <ControlStock fila={fila} alCambiar={(n) => ajustarStock(fila, n)} />
                    </td>
                    <td className="col-span-2 lg:px-4 lg:py-3">
                      <div className="flex gap-2 lg:justify-end">
                        <button className="btn-secundario h-9 px-3 text-sm" onClick={() => abrirFormulario(fila)}>Editar</button>
                        <button className="btn-secundario h-9 px-3 text-sm" onClick={() => cambiarVisible(fila)}>{fila.activo ? "Ocultar" : "Mostrar"}</button>
                        <button className="h-9 rounded-xl px-3 text-sm font-semibold text-mag hover:bg-mag/5" onClick={() => eliminar(fila)}>Eliminar</button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {borrador && (
        <div className="fixed inset-0 z-30 flex items-end justify-center bg-ink/50 sm:items-center sm:p-6" onClick={() => !guardando && setBorrador(null)}>
          <form
            onSubmit={guardarProducto}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[92dvh] w-full max-w-xl space-y-4 overflow-y-auto rounded-t-3xl bg-white p-5 sm:rounded-3xl sm:p-6"
            role="dialog"
            aria-modal="true"
            aria-labelledby="titulo-producto"
          >
            <div className="flex items-center justify-between">
              <h2 id="titulo-producto" className="font-display text-xl font-extrabold">{borrador.id ? "Editar producto" : "Nuevo producto"}</h2>
              <button type="button" className="h-10 w-10 rounded-full text-2xl text-suave" aria-label="Cerrar" onClick={() => setBorrador(null)}>×</button>
            </div>

            <div className="flex items-center gap-3">
              {vistaFoto || borrador.fotoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={vistaFoto ?? borrador.fotoUrl!} alt="" className="h-20 w-20 rounded-xl object-cover" />
              ) : (
                <div className="grid h-20 w-20 place-items-center rounded-xl bg-crema text-3xl" aria-hidden="true">📷</div>
              )}
              <label className="btn-secundario grid cursor-pointer place-items-center text-sm">
                {vistaFoto || borrador.fotoUrl ? "Cambiar foto" : "Subir foto"}
                <input type="file" accept="image/*" className="sr-only" onChange={(e) => setArchivo(e.target.files?.[0] ?? null)} />
              </label>
            </div>

            <label className="campo">
              Nombre del producto
              <input required minLength={2} maxLength={80} value={borrador.nombre} onChange={(e) => setBorrador({ ...borrador, nombre: e.target.value })} placeholder="Ej.: Polera algodón" />
            </label>
            <label className="campo">
              Categoría
              <input list="categorias" value={borrador.categoria} onChange={(e) => setBorrador({ ...borrador, categoria: e.target.value })} placeholder="Ej.: Poleras" />
              <datalist id="categorias">{categorias.map((c) => <option key={c} value={c} />)}</datalist>
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="campo">
                Precio por menor (S/)
                <input required inputMode="decimal" value={borrador.precioMenor} onChange={(e) => setBorrador({ ...borrador, precioMenor: e.target.value })} placeholder="15" />
              </label>
              <label className="campo">
                Precio por mayor (S/)
                <input required inputMode="decimal" value={borrador.precioMayor} onChange={(e) => setBorrador({ ...borrador, precioMayor: e.target.value })} placeholder="12" />
              </label>
            </div>
            <label className="campo">
              Precio por mayor desde (unidades)
              <input required inputMode="numeric" value={borrador.minimoMayor} onChange={(e) => setBorrador({ ...borrador, minimoMayor: e.target.value.replace(/\D/g, "") })} />
            </label>

            <fieldset className="space-y-3 rounded-2xl bg-crema p-4">
              <legend className="sr-only">Stock</legend>
              <p className="font-display font-extrabold">Stock en almacén</p>
              <div className="grid grid-cols-2 gap-3">
                <label className="campo">
                  Unidades que tienes
                  <input inputMode="numeric" value={borrador.stock} onChange={(e) => setBorrador({ ...borrador, stock: e.target.value.replace(/\D/g, "") })} placeholder="Sin control" />
                </label>
                <label className="campo">
                  Avisarme cuando queden
                  <input inputMode="numeric" value={borrador.stockMinimo} onChange={(e) => setBorrador({ ...borrador, stockMinimo: e.target.value.replace(/\D/g, "") })} />
                </label>
              </div>
              <p className="text-xs text-suave">Déjalo vacío si no quieres controlar el stock de este producto. Cuando marques un pedido como pagado, se descuenta solo.</p>
            </fieldset>

            {error && <p className="aviso-error" role="alert">{error}</p>}
            <button className="btn-principal w-full" disabled={guardando}>{guardando ? "Guardando…" : "Guardar producto"}</button>
          </form>
        </div>
      )}

      <Aviso texto={aviso} />
    </div>
  );
}

// Ajuste rápido de stock (+/−) sin abrir el formulario
function ControlStock({ fila, alCambiar }: { fila: FilaProducto; alCambiar: (n: number) => void }) {
  const [valor, setValor] = useState(fila.stock === null ? "" : String(fila.stock));
  useEffect(() => setValor(fila.stock === null ? "" : String(fila.stock)), [fila.stock]);

  if (fila.stock === null) {
    return (
      <div className="flex items-center gap-2">
        <EtiquetaStock p={fila} />
        <button className="text-xs font-semibold text-mag" onClick={() => alCambiar(0)}>Controlar stock</button>
      </div>
    );
  }
  const guardar = () => {
    const n = Math.max(0, Math.round(Number(valor || 0)));
    if (n !== fila.stock) alCambiar(n);
  };
  return (
    <div className="flex items-center gap-2">
      <div className="flex items-center gap-1">
        <button className="btn-cant" aria-label="Quitar una unidad" disabled={fila.stock === 0} onClick={() => alCambiar(fila.stock! - 1)}>−</button>
        <input
          className="h-9 w-16 rounded-lg border border-linea text-center font-semibold"
          inputMode="numeric"
          aria-label={`Stock de ${fila.nombre}`}
          value={valor}
          onChange={(e) => setValor(e.target.value.replace(/\D/g, ""))}
          onBlur={guardar}
          onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
        />
        <button className="btn-cant" aria-label="Sumar una unidad" onClick={() => alCambiar(fila.stock! + 1)}>+</button>
      </div>
      <EtiquetaStock p={fila} />
    </div>
  );
}
