# Historial del proyecto

## Fase 1 — Prototipo
- Catálogo con precio por menor y por mayor, carrito y mensaje de pedido por WhatsApp.
- Tienda de demostración `textiles-ejemplo`.

## Fase 2 — Cuentas y base de datos
- Registro e inicio de sesión con Supabase Auth.
- Cada usuario crea su tienda (link propio, WhatsApp, pagos y agencias).
- Panel para agregar, editar, ocultar y eliminar productos con foto.
- El catálogo lee las tiendas desde Supabase.

## Fase 3 — Publicación y diseño
- Publicado en Vercel.
- Landing completa y diseño adaptable a celular y computadora (ancho completo).
- Tienda de prueba **Textiles Andinos** con 42 productos en 14 categorías.
- Recuperar y cambiar contraseña.
- Formulario del cliente con nombre y apellido, DNI y celular validados.

## Fase 4 — Panel del negocio
- Panel con menú lateral / barra inferior y 4 secciones: **Resumen, Pedidos, Productos, Perfil**.
- Pedidos guardados en la base de datos con código y estados.
- Control de stock con descuento automático al marcar pagado y devolución al cancelar.
- Perfil del negocio (logo, ciudad, horario, dirección, RUC) y datos privados del dueño.
- Datos de ejemplo (stock y 40 pedidos con código `EJ…`) para la tienda de prueba.

## Fase 5 — Diseño por negocio y seguridad
- Sección **Diseño**: 12 plantillas de colores por rubro, colores a mano, cabecera degradada o sólida, vista previa en vivo y revisión de legibilidad.
- El catálogo de cada tienda usa sus propios colores.
- Seguridad de cuentas: contraseña de 8+ con letras y números (también en Supabase), medidor, límite de intentos, campo anti‑robots, mensajes que no revelan cuentas, contraseña actual para cambiarla, cerrar sesión en todos los equipos, espera de 1 minuto para pedir otro enlace de recuperación.
- Cabeceras de seguridad en todas las páginas y panel sin caché.

## Fase 6 — Listo para clientes reales
- Freno a pedidos falsos: validación en el servidor y límites por celular, conexión y tienda (`fase6.sql`).
- Aviso de pedidos “fantasma” (más de 2 días como Nuevo).
- Páginas de **Términos de uso** y **Privacidad** (Ley 29733) y casilla obligatoria al registrarse.
- Cron diario `/api/salud` para que Supabase no se pause; copia semanal de la base de datos con GitHub Actions.
- Plantillas de correo en español (`supabase/correos/`) y guía para activar *Confirm email* con Brevo.
- Se borraron los 40 pedidos de ejemplo; la tienda `textiles-ejemplo` es solo demostración (sin WhatsApp).
- Enlaces de correo más estrictos (solo rutas internas).

## Fase 7 — Tallas y colores
- Cada producto puede tener tallas, colores o ambos, **con stock propio por combinación** (`fase7.sql`).
- Editor en Productos con plantillas de tallas, colores y stock por combinación.
- En el catálogo, el cliente elige cantidades por talla y color; el precio por mayor cuenta el total del producto (docena surtida).
- El pedido, el mensaje de WhatsApp y el panel muestran la talla y el color; el stock se descuenta y devuelve por variante.
- Se quitaron permisos de escritura sobrantes de los visitantes en `tiendas` y `productos`.

## Fase 8 — Aviso de pedido nuevo
- Correo al dueño con el detalle de cada pedido nuevo (Brevo API desde la base de datos con `pg_net`; clave en Supabase Vault) (`fase8.sql`).
- Interruptor en Perfil para apagar o prender los avisos.

## Fase 9 — Comprobante de pago
- Página `/<tienda>/pago/<codigo>` donde el cliente sube la captura de su Yape, Plin o transferencia (`fase9.sql`).
- Carpeta privada `comprobantes`: solo el dueño de la tienda puede ver la foto; máximo 3 fotos por pedido, solo pedidos Nuevos de los últimos 7 días.
- Botón **Subir comprobante** en el catálogo después de enviar el pedido y enlace en el mensaje “Escribir al cliente”.
- En Pedidos: etiqueta 🧾, aviso y botón **Ver comprobante**; correo al dueño cuando llega un comprobante.

## Fase 10 — Número de envío
- Al marcar un pedido como enviado se anota el N.° de guía u orden y la clave de recojo de la agencia (`fase10.sql`); se puede editar después.
- El mensaje “Escribir al cliente” de pedidos enviados y entregados incluye la guía y la clave.
- La búsqueda de Pedidos también encuentra por N.° de guía.

## Fase 11 — Lista de clientes
- Nueva sección **Clientes** en el panel: clientes agrupados por celular a partir de los pedidos (sin tabla nueva), con compras pagadas, gasto, unidades y último pedido.
- Filtros de frecuentes, por recuperar (60+ días) y sin compra pagada; orden por reciente, gasto o compras.
- Mensaje de WhatsApp editable con `{nombre}`, botón para copiar números y enlace a sus pedidos.
- Pedidos ahora también se buscan por celular (y aceptan `?q=` en la dirección).

## Fase 12 — Exportar a Excel
- Pedidos en `.xlsx` por rango de fechas (Resumen, Pedidos y Detalle de productos), clientes e inventario (con tallas y colores).
- Archivos armados en el navegador con `write-excel-file` (se carga solo al descargar); fechas en hora de Lima, montos con formato S/, celulares y guías como texto.

## Fase 13 — Más de un precio por mayor
- Hasta 3 precios por mayor extra por producto (ej. 12+ S/ 12, 50+ S/ 10, 100+ S/ 9) en `productos.escalas` (`fase13.sql`), revisados por la base de datos.
- `registrar_pedido` calcula el precio con `pm_precio`, sumando todas las tallas y colores del producto.
- Catálogo: escalas en la tarjeta y en el selector de tallas, aviso “faltan N para S/ X” y etiqueta “hasta −X%”.
- Panel: editor “Más precios por mayor” en Productos, escalas en la lista y columna en el Excel de inventario.

## Fase 14 — Panel de administrador
- Página `/admin` (solo administradores, tabla privada `admins`): totales de cuentas, tiendas, pedidos y ventas; lista de tiendas con búsqueda, filtros, orden y Excel.
- Pausar y reactivar tiendas con motivo: el catálogo deja de mostrarse, la base de datos rechaza pedidos nuevos y el dueño ve un aviso en su panel.
- Enlace “Administración” en el panel para los administradores.

## Fase 15 — Planes
- Planes Gratis (30 productos) y Pro (2000 productos y más precios por mayor), revisados por la base de datos (`fase15.sql`). Sin cobros en la app.
- Página **Mi plan** con uso de productos y botón **Quiero el plan Pro**; aviso en Productos al acercarse al límite.
- Administración: plan de cada tienda, filtro “Piden Pro” y botón **Cambiar plan** (1, 3 o 12 meses o sin fin).
- Sección **Planes** en la página de inicio.

## Fase 16 — Instalar en el celular (PWA)
- Manifiesto del panel (`/manifest.webmanifest`, abre `/panel`) con íconos del logo (normales y *maskable*) e ícono para iPhone.
- Cada catálogo es instalable por sus clientes: `/[slug]/manifest.webmanifest` con nombre y color de la tienda, e ícono generado (`/[slug]/icono/192|512`) con su logo o su inicial.
- Service worker mínimo con página **Sin conexión**; botón **Instalar** en Resumen y enlace en el pie del catálogo (con pasos para iPhone).

## Fase 17 — Varias personas por tienda
- El dueño invita ayudantes por correo desde **Equipo**; el enlace se envía por WhatsApp y vence en 7 días.
- El ayudante entra con su propia cuenta y atiende pedidos, productos y clientes; Perfil, Diseño, Plan y Equipo siguen siendo solo del dueño.
- Límite: 1 ayudante en Gratis, 5 en Pro. Página `/unirse/<código>` y "Dejar de ayudar" en Mi cuenta.
- Reglas de la base de datos abiertas al equipo (`pm_es_equipo`) y probadas como dueño, ayudante, otra persona y visitante.

## Fase 18 — Pruebas automáticas y registro de errores
- 25 pruebas de la app con Vitest (precios y escalas, carrito, WhatsApp, datos del cliente, contraseñas, planes, clientes, colores, enlaces, errores).
- `supabase/pruebas.sql`: 33 comprobaciones de permisos en la base de datos que se deshacen solas.
- GitHub corre lint, tipos y ambas pruebas en cada cambio.
- Registro propio de errores (en vez de Sentry, sin otra cuenta): navegador y servidor, sin datos personales, visible en `/admin/errores`. Pantalla "Algo salió mal" con botón para reintentar.
- Publicación automática desde GitHub preparada (falta que la dueña conecte el repositorio en Vercel, ver DESPLIEGUE §9).

## Fase 19 — Eliminar cuenta y textos legales
- Botón **Eliminar mi cuenta** en Perfil (dueños y ayudantes): borra fotos, comprobantes y la cuenta con todo lo de la tienda (derecho de cancelación, ARCO).
- Términos: nueva sección de pagos, cancelaciones y reembolsos.
- Catálogo: aviso de que el total no incluye el envío.
- Registro: "Soy mayor de edad y acepto…".
- Foco visible también en textos largos y secciones desplegables.
- `supabase/pruebas.sql`: 37 comprobaciones (borrado de cuenta incluido).

## Fase 20 — Invitación encontrada desde cualquier equipo
- Si quien fue invitado entra sin pasar por el enlace (otro equipo, después de recuperar su contraseña), el panel le muestra "Te invitaron a ayudar en …" con el botón para aceptar, en vez de solo "Creemos tu tienda".
- El registro avisa si el correo ya tiene cuenta (antes decía "Revisa tu correo" y no llegaba nada).

## Fase 21 — Datos de los ayudantes
- El ayudante llena nombre y apellido, DNI y celular en **Mi cuenta**; mientras falten, el panel le muestra un aviso.
- El dueño los ve en **Equipo** (celular con enlace a WhatsApp). Nadie más los ve, y dejan de verse si el ayudante sale del equipo.
- `supabase/pruebas.sql`: 41 comprobaciones.

## Fase 22 — Horario por días y ubicación
- Perfil: horario con casillas por día y horas de apertura y cierre (botón para copiar el lunes); se arma solo el resumen.
- Perfil: "¿Dónde atiendes?" → solo tienda virtual o tienda física con dirección, referencia y punto exacto (usar mi ubicación o pegar link de Google Maps), con vista del mapa (OpenStreetMap, sin claves).
- Catálogo: chip "Abierto ahora / Cerrado · abre …" con la hora de Lima, chip de tienda física o virtual, y sección "Dónde estamos" con mapa, botón "Cómo llegar" y horario de la semana.
- Se permite la ubicación del navegador solo en nuestra propia página (`Permissions-Policy: geolocation=(self)`).

## Fase 23 — Sucursales y dirección automática
- Perfil: los links cortos de Google Maps (`maps.app.goo.gl/…`) ya se reconocen. Al pegar el link o tocar *Estoy aquí*, se completa sola la dirección (calle y zona) y la ciudad si estaba vacía.
- Ruta `/api/ubicacion` (solo con sesión): abre el link corto siguiendo solo dominios de Google y busca la dirección con OpenStreetMap (Nominatim, gratis, sin claves).
- Tiendas físicas con varias sucursales (hasta 10), cada una con nombre, dirección, referencia y mapa. El catálogo muestra todas con su botón *Cómo llegar*.
- `supabase/pruebas.sql`: 46 comprobaciones.

## Fase 24 — Más capacidad con los planes gratis
- La app corre en São Paulo (`gru1`), junto a la base de datos: menos idas y vueltas por consulta.
- El catálogo se guarda en caché 60 segundos (sin sesión, cliente público). Al guardar en el panel se actualiza al momento con `/api/refrescar`.
- Las fotos se sirven por la ruta `/fotos/…` (Supabase las entrega con `no-cache`) y Vercel las guarda en su caché 30 días, así casi no se gasta la transferencia gratis de Supabase.
- Hasta 60 pedidos por hora desde la misma conexión (oficinas y operadores móviles comparten conexión).
- Prueba de carga antes del cambio: 30 visitas a la vez sin errores, ~1 s por página.

## Fase 25 — Revisión de seguridad
- Límites por usuario y por IP en la base (funciones y escrituras directas) y en las rutas `/api`.
- Corregido: el límite de pedidos por conexión se podía saltar falsificando `X-Forwarded-For`; ahora se usa `cf-connecting-ip`.
- Corregido: el bucket público `fotos` aceptaba cualquier archivo de cualquier tamaño; ahora solo imágenes de hasta 2 MB.
- 11 reglas nuevas de validación en la base; las rutas que cambian algo revisan el origen (CSRF); CORS cerrado.
- Cierre de sesión tras 12 h sin uso en el panel y en la administración.
- `supabase/pruebas.sql`: 55 comprobaciones; pruebas de la app: 37.

## Fase 26 — Arreglos de la auditoría de seguridad
- Los datos internos de las tiendas (dueño, plan, motivo de pausa, avisos) ya no los puede leer cualquiera; el panel los recibe con `mi_tienda()`.
- Regla CSP: la página solo carga código propio, datos y fotos de Supabase y el mapa de OpenStreetMap.
- Cookies de sesión solo por https en producción.
- Límites al ver un pedido para pagar (contra quien prueba códigos) y al subir comprobantes.
- Limpieza del asesor de Supabase: `search_path` fijo y permisos sobrantes quitados.
- `supabase/pruebas.sql`: 64 comprobaciones.

## Fase 27 — Administrador en una cuenta aparte
- La cuenta dueña de la tienda de ejemplo `textil` dejó de ser administrador: ahora es solo una tienda.
- La base impide mezclar roles: un administrador no puede tener tienda ni ser ayudante, y viceversa.
- El panel de tienda ya no muestra el enlace a Administración; el administrador entra directo a `/admin`.
- Cuenta de administrador nueva (aparte, sin tienda) agregada el 4/12/2026. Se borraron dos cuentas sin uso (una con una tienda vacía).

## Fase 28 — Herramientas del administrador
- **Cobros** (`/admin/cobros`): anotar lo que paga cada tienda (la app no cobra), totales del mes, del mes pasado y por tienda, Excel.
- **Pro por vencer**: aviso en `/admin` de las tiendas cuyo Pro vence en 7 días o venció hace poco, con filtro y etiqueta en cada tienda.
- **Crecimiento por semana**: gráfico de tiendas nuevas, pedidos, ventas y lo cobrado (12 semanas).
- **Correo** a los administradores cuando una tienda pide Pro.
- **Historial** (`/admin/historial`): pausas, cambios de plan, cobros y errores borrados, sin poder editarse.
- Menú en la cabecera de Administración: Tiendas · Cobros · Historial · Errores.

## Fase 29 — Prueba de seguridad completa
- Se atacó la app publicada sin cuenta (104 pruebas: tablas, funciones, archivos, GraphQL, redirecciones, XSS, cabeceras, límites) y la base como extraño, ayudante, dueño, visitante y administrador (más de 100 intentos).
- Arreglado: cualquiera podía saber si una tienda es Pro (`pm_plan_de`); cualquier cuenta sin tienda podía subir fotos sin límite; el dueño podía poner a su tienda un link reservado (`admin`, `panel`…); permiso sobrante para borrar tiendas; función interna de Supabase abierta.
- Dependencias: PostCSS forzado a 8.5.34 (`overrides`); `npm audit` sin vulnerabilidades.

## Fase 30 — Verificación en dos pasos y borrado de fotos
- **Dos pasos (opcional para dueños y ayudantes, obligatorio para el administrador):** contraseña + código de 6 números de una app (Google Authenticator, Microsoft Authenticator, Authy). Se activa en **Mi cuenta → Verificación en dos pasos**; el administrador en **/admin/seguridad**.
- Página **/entrar/verificar** para escribir el código después de la contraseña. También se pide al cambiar la contraseña, al eliminar la cuenta y después de "¿Olvidaste tu contraseña?".
- En la base, quien tiene dos pasos y solo puso la contraseña no ve ni cambia nada (`pm_uid()`); el administrador sin código no es administrador.
- **Arreglado:** al borrar un producto o cambiar una foto, el archivo viejo se quedaba guardado (faltaba una regla de lectura en `fotos`). Probado en vivo: ahora se borra.
- `supabase/pruebas.sql`: 8 comprobaciones nuevas (71 en total en la base actual); pruebas de la app: 46.

## Fase 31 — El stock se aparta apenas llega el pedido
- Antes el stock bajaba recién al marcar **pagado**: dos clientes podían pedir las mismas últimas unidades. Ahora `registrar_pedido` las **aparta en el momento** (`supabase/fase31.sql`).
- Dos pedidos al mismo tiempo no toman las mismas unidades (cada producto/talla se bloquea mientras se guarda el pedido).
- **Cancelar** devuelve las unidades; **Reabrir** las vuelve a apartar y, si ya no alcanza, avisa y no reabre.
- Si el cliente pidió más de lo que quedaba, el detalle del pedido muestra ⚠️ *Pidió X, solo quedaban Y*.
- **Arreglado:** el carrito guardado en el celular conservaba productos que después se agotaron o se borraron (y los sumaba al total). Ahora se ajusta al stock al abrir el catálogo.
- Los pedidos *Nuevo* anteriores a esta fase no tenían nada apartado: se descuentan como antes, al marcarlos pagados.
- `supabase/pruebas.sql`: 9 comprobaciones nuevas con pedidos de prueba (el aviso por correo se apaga durante la prueba y todo se deshace); pruebas de la app: 47.

## Fase 32 — Los pedidos sin pagar se cancelan solos
- Cada hora, la base cancela los pedidos **Nuevo sin comprobante** que pasaron los días elegidos por la tienda (**3 por defecto**; 1 a 30 o **Nunca** en Perfil) y devuelve su stock. Así nadie puede bloquear stock con pedidos falsos o abandonados (`supabase/fase32.sql`, con `pg_cron` incluido en el plan gratis).
- El panel muestra 🕒 desde cuándo se cancelará cada pedido y, en los cancelados así, el motivo. **Reabrir** quita la marca.
- La página para subir el comprobante explica cuando el pedido fue cancelado.
- `supabase/pruebas.sql`: 8 comprobaciones nuevas.

## Fase 33 — Historial de stock y stock por talla más rápido
- **📜 Historial de stock** (`/panel/productos/historial`): cada cambio queda anotado con el motivo (pedido, cancelado, cancelado solo, reabierto, ajuste a mano), el código del pedido y quién lo hizo. Lo escribe la base (`supabase/fase33.sql`); el equipo solo lo lee. Se guarda 180 días.
- En **Productos**, los productos con tallas y colores se corrigen con **− / +** por talla, sin abrir Editar.
- En el **Inicio**, **Para reponer** también muestra las tallas o colores agotados (antes solo el total del producto).
- `supabase/pruebas.sql`: 5 comprobaciones nuevas.

## Fase 34 — El cliente sigue su pedido
- La página `/<tienda>/pago/<código>` ahora es **Tu pedido**: muestra los pasos (recibido, pago confirmado, enviado, listo para recoger), el número de guía, el aviso de cuándo se cancela solo y lo que pidió. Si el pedido está nuevo, ahí mismo sube su comprobante.
- La base la entrega con `seguimiento_pedido` (`supabase/fase34.sql`): sin nombre, celular ni clave de recojo.
- El catálogo dice **Ver mi pedido** y el mensaje de WhatsApp del panel lleva el enlace en todos los estados menos cancelado.
- `supabase/pruebas.sql`: 3 comprobaciones nuevas. `pruebas/seguimiento.test.ts`: 4 pruebas.

## Diseño 2026
- Letra nueva (Geist) en toda la app, títulos grandes y apretados, botones redondos, tarjetas planas sin sombra, fondo neutro.
- Página de inicio rehecha: calculadora para probar el precio por mayor y ver cómo llega el pedido a WhatsApp, secciones sin emojis ni círculos decorativos.
- Catálogo: cabecera sin adornos, buscador y categorías redondeados, tarjetas de producto planas.
- Panel: menú lateral y cabecera en negro (antes degradado).

## Catálogo del cliente 2026
- Portada de la tienda en un bloque redondeado con el color de la tienda (se respeta sólido o degradado): logo, nombre grande, descripción y datos claros (pagos, agencias de envío, tienda física o virtual, horario con "abierto ahora").
- Franja "Elige · Ahorra · Envía" que explica el precio por mayor en 3 pasos.
- Buscador y categorías juntos y fijos arriba al bajar; las categorías en una sola fila que se desliza.
- Tarjeta de producto nueva: precio por mayor grande en verde, precio por menor debajo, control de cantidad [− n +], barra de avance hacia el siguiente precio y número de unidades sobre la foto.
- Pedido: líneas con foto, total grande, forma de pago en botones redondos; en celular, barra flotante negra con el total y el número de unidades.
- Ventana de tallas y colores, página "Tu pedido" (seguimiento y comprobante) y aviso de catálogo pausado con íconos en vez de emojis.
- Columnas del catálogo según el ancho real de pantalla (2, 3, 4 o 5); los cortes usan rem porque Tailwind 4 ordena mal los cortes en px.
- La vista previa de Panel → Diseño muestra el catálogo nuevo.

## Pendientes
- [x] Borrar los pedidos de ejemplo antes del uso real.
- [x] Activar *Confirm email* con Brevo (ver DESPLIEGUE.md §7).
- [x] Agregar el secreto `SUPABASE_DB_URL` para las copias semanales (primera copia OK el 3/12/2026).
- [x] Correo de contacto en `src/lib/legal.ts`.
- [ ] Revisión legal de los textos de términos y privacidad.
- [ ] Nombre o razón social del responsable de los datos en la Política de privacidad.
- [x] Conectar el repositorio de GitHub a Vercel para publicar con cada push (pasos en DESPLIEGUE §9).
- [x] Pruebas automáticas y registro de errores (fase 18).
- [x] Exportar pedidos a Excel (fase 12).
- [x] Notificación al dueño cuando llega un pedido nuevo (fase 8).
- [x] Verificación en dos pasos (MFA) para los dueños (fase 30).
