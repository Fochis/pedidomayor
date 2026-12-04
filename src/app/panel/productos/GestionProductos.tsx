"use client";

import { refrescarCatalogo } from "@/lib/refrescarCatalogo";
import { useEffect, useMemo, useState } from "react";
import ExportarInventario from "./ExportarInventario";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { PLANES, planDe } from "@/lib/planes";
import { crearClienteNavegador } from "@/lib/supabase/cliente";
import { aProducto, type FilaProducto, type FilaTienda, type FilaVariante } from "@/lib/db";
import { nombreVariante, soles } from "@/lib/pedido";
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
  tallas: string[];
  colores: string[];
  stockVar: Record<string, string>; // "talla|color" -> unidades ("" = sin control)
  escalas: { desde: string; precio: string }[]; // más precios por mayor (opcional, hasta 3)
};

const MAX_ESCALAS = 3;

const claveVar = (talla: string | null, color: string | null) => `${talla ?? ""}|${color ?? ""}`;

// Todas las combinaciones de talla y color del borrador
function combinaciones(b: Pick<Borrador, "tallas" | "colores">) {
  if (!b.tallas.length && !b.colores.length) return [];
  const ts: (string | null)[] = b.tallas.length ? b.tallas : [null];
  const cs: (string | null)[] = b.colores.length ? b.colores : [null];
  return ts.flatMap((talla) => cs.map((color) => ({ talla, color, clave: claveVar(talla, color) })));
}

const PLANTILLAS_TALLAS: [string, string[]][] = [
  ["S · M · L · XL", ["S", "M", "L", "XL"]],
  ["Niños 2–16", ["2", "4", "6", "8", "10", "12", "14", "16"]],
  ["Pantalón 28–36", ["28", "30", "32", "34", "36"]],
  ["Calzado 35–40", ["35", "36", "37", "38", "39", "40"]],
  ["Talla única", ["Única"]],
];

type Filtro = "todos" | "bajo" | "agotado" | "oculto";

const VACIO: Borrador = {
  nombre: "", categoria: "", precioMenor: "", precioMayor: "", minimoMayor: "12", stock: "", stockMinimo: "6", fotoUrl: null,
  tallas: [], colores: [], stockVar: {}, escalas: [],
};

export default function GestionProductos({ tienda, productos, usuarioId }: Props) {
  const router = useRouter();
  const supabase = crearClienteNavegador();
  const [borrador, setBorrador] = useState<Borrador | null>(null);
  const [editando, setEditando] = useState<FilaProducto | null>(null);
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

  const plan = planDe(tienda);
  const limite = PLANES[plan].productos;
  const lleno = productos.length >= limite;
  const conEscalas = PLANES[plan].escalas;

  function nuevoProducto() {
    if (lleno) return mostrar(`Llegaste a ${limite} productos, el máximo del plan ${PLANES[plan].nombre}`);
    abrirFormulario();
  }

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
    setEditando(p ?? null);
    const vs = [...(p?.variantes ?? [])].sort((a, b) => a.orden - b.orden);
    const unicos = (xs: (string | null)[]) => Array.from(new Set(xs.filter((x): x is string => !!x)));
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
            tallas: unicos(vs.map((v) => v.talla)),
            colores: unicos(vs.map((v) => v.color)),
            stockVar: Object.fromEntries(vs.map((v) => [claveVar(v.talla, v.color), v.stock === null ? "" : String(v.stock)])),
            escalas: [...(p.escalas ?? [])]
              .sort((a, b) => Number(a.desde) - Number(b.desde))
              .map((e) => ({ desde: String(e.desde), precio: String(Number(e.precio)) })),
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
    // Más precios por mayor: cada uno desde más unidades y con precio más bajo que el anterior
    const escalas: { desde: number; precio: number }[] = [];
    let previo = { desde: minimo, precio: mayor };
    for (const e of borrador.escalas.filter((x) => x.desde.trim() || x.precio.trim())) {
      const desde = Math.round(Number(e.desde));
      const precio = Math.round(Number(e.precio.replace(",", ".")) * 100) / 100;
      if (!(desde > previo.desde)) return setError(`Cada precio por mayor extra debe ser desde más unidades que el anterior (más de ${previo.desde}).`);
      if (!(precio > 0) || !(precio < previo.precio)) return setError(`El precio desde ${desde} unidades debe ser menor que ${soles(previo.precio)}.`);
      if (desde > 100000) return setError("La cantidad es demasiado grande.");
      escalas.push({ desde, precio });
      previo = { desde, precio };
    }
    if (escalas.length > MAX_ESCALAS) return setError(`Puedes poner hasta ${MAX_ESCALAS} precios por mayor extra.`);
    if (!conEscalas) {
      // Plan Gratis: se guardan tal cual las que ya tenía (si bajó de plan); no se pueden agregar
      escalas.splice(0, escalas.length, ...(editando?.escalas ?? []).map((x) => ({ desde: Number(x.desde), precio: Number(x.precio) })));
    }
    const combos = combinaciones(borrador);
    if (combos.length > 120) return setError("Son demasiadas combinaciones de talla y color (máximo 120).");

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
      escalas,
      stock_minimo: stockMinimo,
      foto_url: fotoUrl,
      // Con tallas/colores el stock del producto es la suma de ellas (lo calcula la base de datos)
      ...(combos.length ? {} : { stock }),
    };
    const respuesta = borrador.id
      ? await supabase.from("productos").update(datos).eq("id", borrador.id).select("id").single()
      : await supabase.from("productos").insert({ ...datos, tienda_id: tienda.id }).select("id").single();
    if (respuesta.error || !respuesta.data) {
      setGuardando(false);
      if (respuesta.error?.message.includes("límite de productos")) return setError(`Llegaste a ${limite} productos, el máximo de tu plan. Mira el plan Pro en «Mi plan».`);
      if (respuesta.error?.message.includes("plan Pro")) return setError("Más precios por mayor es del plan Pro.");
      return setError("No se pudo guardar. Revisa los datos e inténtalo otra vez.");
    }
    const errorVariantes = await guardarVariantes(respuesta.data.id, combos, borrador.stockVar);
    setGuardando(false);
    if (errorVariantes) return setError("El producto se guardó, pero no las tallas y colores. Inténtalo otra vez.");

    const anterior = rutaDeFoto(borrador.fotoUrl);
    if (archivo && anterior) await supabase.storage.from("fotos").remove([anterior]);

    setBorrador(null);
    mostrar(borrador.id ? "Producto actualizado ✅" : "Producto agregado ✅");
    router.refresh();
    refrescarCatalogo();
  }

  // Deja en la base de datos exactamente las combinaciones del formulario
  async function guardarVariantes(productoId: string, combos: ReturnType<typeof combinaciones>, stockVar: Record<string, string>) {
    const existentes = editando?.variantes ?? [];
    const porClave = new Map(existentes.map((v) => [claveVar(v.talla, v.color), v]));
    const quedan = new Set(combos.map((c) => c.clave));
    const borrar = existentes.filter((v) => !quedan.has(claveVar(v.talla, v.color))).map((v) => v.id);
    const filas = combos.map((c, orden) => {
      const texto = (stockVar[c.clave] ?? "").trim();
      return { producto_id: productoId, talla: c.talla, color: c.color, stock: texto === "" ? null : Math.max(0, Math.round(Number(texto))), orden };
    });
    const actualizar = filas.filter((f) => porClave.has(claveVar(f.talla, f.color))).map((f) => ({ ...f, id: porClave.get(claveVar(f.talla, f.color))!.id }));
    const nuevas = filas.filter((f) => !porClave.has(claveVar(f.talla, f.color)));

    if (borrar.length) {
      const { error } = await supabase.from("variantes").delete().in("id", borrar);
      if (error) return error;
    }
    if (actualizar.length) {
      const { error } = await supabase.from("variantes").upsert(actualizar);
      if (error) return error;
    }
    if (nuevas.length) {
      const { error } = await supabase.from("variantes").insert(nuevas);
      if (error) return error;
    }
    return null;
  }

  async function ajustarStock(p: FilaProducto, nuevo: number) {
    const valor = Math.max(0, nuevo);
    const { error } = await supabase.from("productos").update({ stock: valor }).eq("id", p.id);
    if (error) return mostrar("No se pudo cambiar el stock");
    router.refresh();
    refrescarCatalogo();
  }

  async function ajustarStockVariante(v: FilaVariante, nuevo: number) {
    const { error } = await supabase.from("variantes").update({ stock: Math.max(0, nuevo) }).eq("id", v.id);
    if (error) return mostrar("No se pudo cambiar el stock");
    router.refresh();
    refrescarCatalogo();
  }

  async function cambiarVisible(p: FilaProducto) {
    const { error } = await supabase.from("productos").update({ activo: !p.activo }).eq("id", p.id);
    if (!error) {
      mostrar(p.activo ? "Producto oculto del catálogo" : "Producto visible en el catálogo");
      router.refresh();
      refrescarCatalogo();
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
    refrescarCatalogo();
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
        <div className="flex flex-wrap gap-2">
          <Link href="/panel/productos/historial" className="btn-secundario">📜 Historial</Link>
          <ExportarInventario productos={productos} tienda={tienda.nombre} />
          <button className="btn-principal" onClick={nuevoProducto}>+ Agregar producto</button>
        </div>
      </div>

      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ["Productos", `${numero(productos.length)}`, `de ${numero(limite)} del plan ${PLANES[plan].nombre} · ${categorias.length} categorías`],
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

      {productos.length >= limite - 5 && (
        <div role="status" className={`rounded-2xl border p-4 text-sm ${lleno ? "border-mag/40 bg-[#fdf2f5]" : "border-corn bg-corn-claro"}`}>
          <p className="font-semibold">
            {lleno ? `Llegaste a ${numero(limite)} productos, el máximo del plan ${PLANES[plan].nombre}.` : `Te quedan ${limite - productos.length} productos en el plan ${PLANES[plan].nombre}.`}
          </p>
          <p className="mt-1">
            {plan === "gratis" ? <>Con el plan Pro puedes tener hasta {numero(PLANES.pro.productos)}. <Link href="/panel/plan" className="font-semibold text-mag underline">Ver planes</Link></> : "Si necesitas más, escríbenos."}
          </p>
        </div>
      )}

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
          <button className="btn-principal mt-4" onClick={nuevoProducto}>Agregar mi primer producto</button>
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
                          <p className="text-xs text-suave">{p.categoria}{!fila.activo && " · Oculto"}{resumenVariantes(fila)}</p>
                        </div>
                      </div>
                    </td>
                    <td className="min-w-0 lg:hidden">
                      <p className="truncate font-semibold">{p.nombre}</p>
                      <p className="text-xs text-suave">{p.categoria}{!fila.activo && " · Oculto"}{resumenVariantes(fila)}</p>
                    </td>
                    <td className="lg:px-4 lg:py-3">
                      <span>{soles(p.precioMenor)}</span>
                      <span className="text-suave"> · </span>
                      <b className="text-verde">{soles(p.precioMayor)}</b>
                      <span className="text-xs text-suave"> desde {p.minimoMayor}</span>
                      {!!p.escalas?.length && (
                        <span className="block text-xs text-verde">{p.escalas.map((e) => `${e.desde}+: ${soles(e.precio)}`).join(" · ")}</span>
                      )}
                    </td>
                    <td className="lg:px-4 lg:py-3">
                      <ControlStock fila={fila} alCambiar={(n) => ajustarStock(fila, n)} alCambiarVariante={ajustarStockVariante} />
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
              <input list="categorias" maxLength={40} value={borrador.categoria} onChange={(e) => setBorrador({ ...borrador, categoria: e.target.value })} placeholder="Ej.: Poleras" />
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

            <EditorEscalas borrador={borrador} setBorrador={setBorrador} bloqueado={!conEscalas} />

            <EditorVariantes borrador={borrador} setBorrador={setBorrador} />

            <fieldset className="space-y-3 rounded-2xl bg-crema p-4">
              <legend className="sr-only">Stock</legend>
              <p className="font-display font-extrabold">Stock en almacén</p>
              <div className="grid grid-cols-2 gap-3">
                {combinaciones(borrador).length ? (
                  <div className="campo">
                    Unidades que tienes
                    <p className="flex h-11 items-center rounded-xl bg-white px-3 font-bold">{totalVariantes(borrador) ?? "Sin control"}</p>
                  </div>
                ) : (
                  <label className="campo">
                    Unidades que tienes
                    <input inputMode="numeric" value={borrador.stock} onChange={(e) => setBorrador({ ...borrador, stock: e.target.value.replace(/\D/g, "") })} placeholder="Sin control" />
                  </label>
                )}
                <label className="campo">
                  Avisarme cuando queden
                  <input inputMode="numeric" value={borrador.stockMinimo} onChange={(e) => setBorrador({ ...borrador, stockMinimo: e.target.value.replace(/\D/g, "") })} />
                </label>
              </div>
              <p className="text-xs text-suave">
                {combinaciones(borrador).length
                  ? "Con tallas y colores, el stock es la suma de todas las combinaciones."
                  : "Déjalo vacío si no quieres controlar el stock de este producto."}{" "}
                Se aparta solo cuando llega un pedido y vuelve si lo cancelas.
              </p>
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
function ControlStock({ fila, alCambiar, alCambiarVariante }: {
  fila: FilaProducto;
  alCambiar: (n: number) => void;
  alCambiarVariante: (v: FilaVariante, n: number) => void;
}) {
  const [valor, setValor] = useState(fila.stock === null ? "" : String(fila.stock));
  useEffect(() => setValor(fila.stock === null ? "" : String(fila.stock)), [fila.stock]);

  if (fila.variantes?.length) {
    const vs = [...fila.variantes].sort((a, b) => a.orden - b.orden);
    const agotadas = vs.filter((v) => v.stock === 0).length;
    return (
      <details className="group">
        <summary className="flex cursor-pointer flex-wrap items-center gap-2">
          <EtiquetaStock p={fila} />
          <span className="text-xs font-semibold text-mag">
            Por talla y color{agotadas > 0 && <span className="text-mag-oscuro"> · {agotadas} agotada{agotadas > 1 ? "s" : ""}</span>}
          </span>
        </summary>
        <ul className="mt-2 space-y-1">
          {vs.map((v) => (
            <li key={v.id} className="flex items-center justify-between gap-2">
              <span className={`min-w-0 truncate text-sm ${v.stock === 0 ? "font-semibold text-mag-oscuro" : ""}`}>{nombreVariante(v)}</span>
              {v.stock === null ? (
                <button className="text-xs font-semibold text-mag" onClick={() => alCambiarVariante(v, 0)}>Controlar stock</button>
              ) : (
                <NumeroStock valor={v.stock} etiqueta={`Stock de ${fila.nombre}, ${nombreVariante(v)}`} alCambiar={(n) => alCambiarVariante(v, n)} />
              )}
            </li>
          ))}
        </ul>
      </details>
    );
  }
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

function resumenVariantes(f: FilaProducto) {
  const vs = f.variantes ?? [];
  if (!vs.length) return "";
  const tallas = new Set(vs.map((v) => v.talla).filter(Boolean)).size;
  const colores = new Set(vs.map((v) => v.color).filter(Boolean)).size;
  return ` · ${[tallas && `${tallas} tallas`, colores && `${colores} colores`].filter(Boolean).join(", ")}`;
}

// Suma del stock de las combinaciones (null si ninguna controla stock)
function totalVariantes(b: Borrador) {
  const valores = combinaciones(b).map((c) => (b.stockVar[c.clave] ?? "").trim()).filter((x) => x !== "");
  return valores.length ? valores.reduce((s, x) => s + Number(x), 0) : null;
}

// Lista de etiquetas (tallas o colores) con campo para agregar
function ListaEtiquetas({ titulo, valores, alCambiar, ejemplo }: { titulo: string; valores: string[]; alCambiar: (v: string[]) => void; ejemplo: string }) {
  const [texto, setTexto] = useState("");
  const agregar = () => {
    const nuevos = texto.split(",").map((x) => x.trim().slice(0, titulo === "Tallas" ? 20 : 30)).filter(Boolean);
    const lista = [...valores];
    for (const n of nuevos) if (!lista.some((x) => x.toLowerCase() === n.toLowerCase())) lista.push(n);
    alCambiar(lista);
    setTexto("");
  };
  return (
    <div className="space-y-2">
      <p className="text-sm font-semibold">{titulo}</p>
      {valores.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {valores.map((v) => (
            <li key={v} className="flex items-center gap-1 rounded-full bg-white py-1 pl-3 pr-1 text-sm font-semibold ring-1 ring-linea">
              {v}
              <button type="button" className="grid h-6 w-6 place-items-center rounded-full text-suave hover:bg-crema hover:text-mag" aria-label={`Quitar ${v}`} onClick={() => alCambiar(valores.filter((x) => x !== v))}>×</button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex gap-2">
        <input
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              agregar();
            }
          }}
          placeholder={ejemplo}
          aria-label={`Agregar ${titulo.toLowerCase()}`}
          className="h-10 min-w-0 flex-1 rounded-xl border border-linea bg-white px-3"
        />
        <button type="button" className="btn-secundario h-10 px-3 text-sm" onClick={agregar} disabled={!texto.trim()}>Agregar</button>
      </div>
    </div>
  );
}

function EditorVariantes({ borrador, setBorrador }: { borrador: Borrador; setBorrador: (b: Borrador) => void }) {
  const [abierto, setAbierto] = useState(borrador.tallas.length > 0 || borrador.colores.length > 0);
  const [todas, setTodas] = useState("");
  const combos = combinaciones(borrador);

  if (!abierto) {
    return (
      <button type="button" className="w-full rounded-2xl border-2 border-dashed border-linea p-4 text-left hover:border-mag/40" onClick={() => setAbierto(true)}>
        <span className="font-display font-extrabold">+ Tallas y colores</span>
        <span className="block text-xs text-suave">Opcional. Para ropa o calzado: cada talla y color con su propio stock.</span>
      </button>
    );
  }
  return (
    <fieldset className="space-y-4 rounded-2xl bg-crema p-4">
      <legend className="sr-only">Tallas y colores</legend>
      <div>
        <p className="font-display font-extrabold">Tallas y colores</p>
        <p className="text-xs text-suave">El precio es el mismo para todas. El precio por mayor se cuenta sumando tallas y colores (docena surtida).</p>
      </div>

      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Tallas rápidas">
        {PLANTILLAS_TALLAS.map(([nombre, lista]) => (
          <button key={nombre} type="button" className="h-8 rounded-full border border-linea bg-white px-3 text-xs font-semibold hover:border-mag" onClick={() => setBorrador({ ...borrador, tallas: lista })}>
            {nombre}
          </button>
        ))}
      </div>
      <ListaEtiquetas titulo="Tallas" valores={borrador.tallas} alCambiar={(tallas) => setBorrador({ ...borrador, tallas })} ejemplo="Ej.: S, M, L" />
      <ListaEtiquetas titulo="Colores" valores={borrador.colores} alCambiar={(colores) => setBorrador({ ...borrador, colores })} ejemplo="Ej.: Negro, Blanco" />

      {combos.length > 0 && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <p className="text-sm font-semibold">Stock de cada combinación <span className="font-normal text-suave">({combos.length})</span></p>
            <div className="flex items-center gap-1">
              <input
                inputMode="numeric"
                value={todas}
                onChange={(e) => setTodas(e.target.value.replace(/\D/g, ""))}
                placeholder="Ej.: 24"
                aria-label="Unidades para todas las combinaciones"
                className="h-9 w-20 rounded-lg border border-linea bg-white px-2 text-center"
              />
              <button
                type="button"
                className="btn-secundario h-9 px-3 text-xs"
                disabled={todas === ""}
                onClick={() => setBorrador({ ...borrador, stockVar: { ...borrador.stockVar, ...Object.fromEntries(combos.map((c) => [c.clave, todas])) } })}
              >
                Poner a todas
              </button>
            </div>
          </div>
          <ul className="max-h-72 divide-y divide-linea overflow-y-auto rounded-xl bg-white">
            {combos.map((c) => (
              <li key={c.clave} className="flex items-center justify-between gap-3 px-3 py-2">
                <span className="min-w-0 truncate text-sm font-semibold">{nombreVariante(c)}</span>
                <input
                  inputMode="numeric"
                  value={borrador.stockVar[c.clave] ?? ""}
                  onChange={(e) => setBorrador({ ...borrador, stockVar: { ...borrador.stockVar, [c.clave]: e.target.value.replace(/\D/g, "") } })}
                  placeholder="Sin control"
                  aria-label={`Stock de ${nombreVariante(c)}`}
                  className="h-9 w-28 rounded-lg border border-linea px-2 text-center"
                />
              </li>
            ))}
          </ul>
        </div>
      )}
      <button
        type="button"
        className="text-sm font-semibold text-mag"
        onClick={() => {
          setBorrador({ ...borrador, tallas: [], colores: [], stockVar: {} });
          setAbierto(false);
        }}
      >
        Quitar tallas y colores
      </button>
    </fieldset>
  );
}

// Más precios por mayor: "desde 50 unidades a S/ 10", "desde 100 a S/ 9"…
function EditorEscalas({ borrador, setBorrador, bloqueado }: { borrador: Borrador; setBorrador: (b: Borrador) => void; bloqueado: boolean }) {
  if (bloqueado) {
    return (
      <div className="space-y-1 rounded-2xl border border-dashed border-linea p-3 text-sm">
        <p className="font-semibold">Más precios por mayor <span className="rounded-full bg-corn-claro px-2 py-0.5 text-xs font-semibold text-cafe">Plan Pro</span></p>
        <p className="text-xs text-suave">Premia a quien compra más: ej. desde 50 unidades a S/ 10 y desde 100 a S/ 9.</p>
        {borrador.escalas.length > 0 && (
          <p className="text-xs">Este producto ya tiene: {borrador.escalas.map((e) => `desde ${e.desde}: S/ ${e.precio}`).join(" · ")} (se mantiene, pero no se puede cambiar).</p>
        )}
        <Link href="/panel/plan" className="text-sm font-semibold text-mag">Ver el plan Pro →</Link>
      </div>
    );
  }
  const cambiar = (i: number, campo: "desde" | "precio", valor: string) =>
    setBorrador({ ...borrador, escalas: borrador.escalas.map((e, j) => (j === i ? { ...e, [campo]: valor } : e)) });
  const quitar = (i: number) => setBorrador({ ...borrador, escalas: borrador.escalas.filter((_, j) => j !== i) });
  const agregar = () => {
    const ultimo = borrador.escalas[borrador.escalas.length - 1];
    const base = Math.round(Number(ultimo?.desde || borrador.minimoMayor || 12));
    setBorrador({ ...borrador, escalas: [...borrador.escalas, { desde: String(base > 0 ? base * 2 : 24), precio: "" }] });
  };

  return (
    <div className="space-y-2 rounded-2xl border border-linea p-3">
      <div>
        <p className="font-semibold">Más precios por mayor <span className="font-normal text-suave">(opcional)</span></p>
        <p className="text-xs text-suave">Premia a quien compra más. Ej.: desde 50 unidades a S/ 10, desde 100 a S/ 9.</p>
      </div>
      {borrador.escalas.map((e, i) => (
        <div key={i} className="flex items-end gap-2">
          <label className="campo flex-1">
            Desde (unidades)
            <input inputMode="numeric" value={e.desde} onChange={(ev) => cambiar(i, "desde", ev.target.value.replace(/\D/g, ""))} placeholder="50" />
          </label>
          <label className="campo flex-1">
            Precio c/u (S/)
            <input inputMode="decimal" value={e.precio} onChange={(ev) => cambiar(i, "precio", ev.target.value.replace(/[^\d.,]/g, ""))} placeholder="10" />
          </label>
          <button type="button" className="h-11 w-11 shrink-0 rounded-xl text-xl text-suave hover:bg-crema" aria-label={`Quitar el precio ${i + 2}`} onClick={() => quitar(i)}>×</button>
        </div>
      ))}
      {borrador.escalas.length < MAX_ESCALAS && (
        <button type="button" className="text-sm font-semibold text-mag" onClick={agregar}>+ Agregar otro precio por mayor</button>
      )}
    </div>
  );
}

// − / número / + para el stock de una talla o color
function NumeroStock({ valor, etiqueta, alCambiar }: { valor: number; etiqueta: string; alCambiar: (n: number) => void }) {
  const [texto, setTexto] = useState(String(valor));
  useEffect(() => setTexto(String(valor)), [valor]);
  const guardar = () => {
    const n = Math.max(0, Math.round(Number(texto || 0)));
    if (n !== valor) alCambiar(n);
    else setTexto(String(valor));
  };
  return (
    <div className="flex shrink-0 items-center gap-1">
      <button className="btn-cant h-8 w-8" aria-label={`Quitar una unidad: ${etiqueta}`} disabled={valor === 0} onClick={() => alCambiar(valor - 1)}>−</button>
      <input
        className="h-8 w-14 rounded-lg border border-linea text-center text-sm font-semibold"
        inputMode="numeric"
        aria-label={etiqueta}
        value={texto}
        onChange={(e) => setTexto(e.target.value.replace(/\D/g, ""))}
        onBlur={guardar}
        onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
      />
      <button className="btn-cant h-8 w-8" aria-label={`Sumar una unidad: ${etiqueta}`} onClick={() => alCambiar(valor + 1)}>+</button>
    </div>
  );
}
