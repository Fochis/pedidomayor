# Arquitectura

PedidoMayor es una aplicación **Next.js 15 (App Router)** que usa **Supabase** como backend: base de datos PostgreSQL, autenticación y almacenamiento de fotos. No hay un servidor propio aparte: la seguridad vive en la base de datos con **Row Level Security (RLS)** y funciones SQL.

```
Navegador ──► Next.js (Vercel) ──► Supabase
   │            páginas y panel       ├─ Postgres + RLS (tiendas, productos, pedidos, perfiles)
   │                                  ├─ Auth (correo y contraseña)
   └──► WhatsApp (wa.me)              └─ Storage (bucket "fotos")
```

## Rutas

| Ruta | Tipo | Descripción |
|---|---|---|
| `/` | Pública | Página de presentación (landing) |
| `/[slug]` | Pública | Catálogo de una tienda, ej. `/textil`. `textiles-ejemplo` es una tienda de demostración escrita en el código |
| `/entrar` | Pública | Crear cuenta / iniciar sesión |
| `/recuperar` | Pública | Pedir correo para recuperar contraseña |
| `/nueva-clave` | Con sesión | Poner contraseña nueva después del correo de recuperación |
| `/auth/confirmar` | API | Recibe el enlace del correo de Supabase y crea la sesión (solo redirige a rutas internas) |
| `/salir` | API (POST) | Cierra sesión |
| `/panel/clientes` | Privada | Lista de clientes armada desde los pedidos (agrupados por celular), con mensaje de WhatsApp |
| `/[slug]/pago/[codigo]` | Pública (no indexada) | Tu pedido: el cliente ve en qué va su pedido (fase 34) y sube la captura de su pago; la ve solo el dueño en Pedidos |
| `/terminos`, `/privacidad` | Públicas | Términos de uso y política de privacidad (Ley 29733) |
| `/api/salud` | API (GET) | Consulta mínima a la base de datos; la llama el cron diario de Vercel para que Supabase no se pause |
| `/panel` | Con sesión | Resumen (dashboard). Si el usuario no tiene tienda, muestra el formulario para crearla |
| `/panel/pedidos` | Con sesión | Lista y estados de pedidos |
| `/panel/productos` | Con sesión | Productos y stock |
| `/panel/productos/historial` | Con sesión | Historial de movimientos de stock (fase 33) |
| `/panel/diseno` | Con sesión | Colores del catálogo (plantillas por rubro y colores a mano) |
| `/panel/perfil` | Con sesión | Datos del negocio y de la cuenta |

`src/middleware.ts` refresca la sesión de Supabase en `/panel/*`, `/entrar`, `/auth/*`, `/salir` y `/nueva-clave`.

## Carpetas y archivos principales

```
src/
├─ app/
│  ├─ page.tsx                  landing
│  ├─ [slug]/page.tsx           catálogo público (usa components/Catalogo)
│  ├─ entrar/ recuperar/ nueva-clave/ auth/ salir/   cuenta y sesión
│  └─ panel/
│     ├─ layout.tsx             carga usuario + tienda; si no hay tienda → CrearTienda
│     ├─ MarcoPanel.tsx         menú lateral (PC) y barra inferior (celular)
│     ├─ NavPanel.tsx           enlaces del menú e íconos
│     ├─ page.tsx + VistaResumen.tsx       Resumen (indicadores, gráfico, alertas)
│     ├─ pedidos/ListaPedidos.tsx          gestión de pedidos
│     ├─ productos/GestionProductos.tsx    productos, fotos y stock
│     ├─ diseno/EditorDiseno.tsx           colores del catálogo con vista previa
│     ├─ perfil/FormularioPerfil.tsx       perfil del negocio y cuenta
│     ├─ etiquetas.tsx          etiquetas de estado y de stock (servidor y cliente)
│     ├─ TarjetaLink.tsx        copiar/compartir el link del catálogo
│     └─ Aviso.tsx              mensajito flotante de confirmación
├─ components/
│  ├─ Catalogo.tsx              catálogo, carrito, formulario de envío, envío a WhatsApp
│  ├─ ProductoImagen.tsx        foto o ilustración del producto
│  ├─ CambiarClave.tsx          cambiar contraseña (pide la actual en el panel)
│  ├─ CampoClave.tsx            campo de contraseña: ver/ocultar, Bloq Mayús, medidor
│  └─ Logo.tsx
├─ lib/
│  ├─ supabase/cliente.ts       cliente de Supabase para el navegador
│  ├─ supabase/servidor.ts      cliente de Supabase para el servidor (cookies)
│  ├─ miTienda.ts               usuario + su tienda (cacheado por petición), nombre privado
│  ├─ obtenerTienda.ts          busca una tienda por slug para el catálogo
│  ├─ db.ts                     tipos de las tablas, estados de pedido, conversiones
│  ├─ pedido.ts                 cálculo de precios, validación del cliente, mensaje de WhatsApp
│  ├─ tiendas.ts                tipos del catálogo, tienda demo y lista de ciudades
│  ├─ fotos.ts                  compresión de fotos (máx. 1000 px JPEG) y rutas en Storage
│  ├─ formato.ts                fechas (zona America/Lima), números y soles
│  ├─ tema.ts                   colores por rubro, contraste (WCAG) y variables CSS
│  └─ seguridad.ts              reglas de contraseña y límite de intentos
└─ middleware.ts
```

**Convención:** el código y los nombres están en español para que cualquier persona del equipo lo entienda.

## Flujo de un pedido

1. El cliente abre `/<slug>`. El servidor lee la tienda y sus productos activos (`obtenerTienda.ts`).
2. Elige cantidades. `pedido.ts` aplica el precio por mayor si la cantidad ≥ mínimo. El stock limita la cantidad máxima.
3. Llena sus datos; `validarCliente()` revisa nombre y apellido, DNI (8 dígitos) y celular (9 dígitos, empieza con 9).
4. Al presionar **Enviar por WhatsApp**:
   - se llama a la función SQL `registrar_pedido` (sin esperar) con los productos y cantidades; **la base de datos recalcula los precios** (no confía en el navegador) y guarda el pedido con estado `nuevo`, **apartando el stock en ese momento** (fase 31);
   - se abre `wa.me/<número de la tienda>` con el mensaje y el código del pedido.
5. El dueño ve el pedido en **Pedidos**, confirma el pago por WhatsApp y lo marca **Pagado**. Si lo cancela, un *trigger* devuelve el stock apartado; si lo reabre, lo vuelve a apartar.

## Decisiones importantes

- **Seguridad en la base de datos:** cada tabla tiene RLS; el navegador usa solo la clave pública. Ver [BASE_DE_DATOS.md](BASE_DE_DATOS.md).
- **Datos privados aparte:** la tabla `tiendas` es pública (el catálogo la necesita), por eso el nombre del dueño se guarda en `perfiles`, que solo él puede leer.
- **DNI del cliente:** solo viaja en el mensaje de WhatsApp; no se guarda en la base de datos ni en el navegador.
- **Fotos livianas:** se comprimen en el navegador antes de subirlas para que el catálogo cargue rápido con datos móviles.
- **Diseño adaptable:** pensado primero para celular; en computadora usa todo el ancho (hasta 1920 px), menú lateral y columnas.
- **Colores por negocio:** el catálogo sobrescribe las variables CSS de la marca (`--color-mag`, `--color-corn`, `--color-crema`…) con los colores de la tienda; Tailwind v4 las usa en todas sus clases, así que no hay que duplicar estilos. `armarTema()` vuelve al color original si alguno no se lee bien.
- **Cabeceras de seguridad** en `next.config.ts` (ver [SEGURIDAD.md](SEGURIDAD.md)).
- **Colores de marca** (definidos en `src/app/globals.css`): magenta `#b0124f`, amarillo maíz `#f6b927`, crema `#fbf7f2`, tinta `#1d1116`. Tipografías Archivo (títulos) y Figtree (texto).
