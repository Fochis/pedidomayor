# Base de datos (Supabase / PostgreSQL)

## Scripts y orden de ejecución

Ejecutar en **Supabase → SQL Editor → Run**, en este orden. Todos se pueden volver a correr sin romper nada.

| Orden | Archivo | Qué hace |
|---|---|---|
| 1 | `supabase/esquema.sql` | Tablas `tiendas` y `productos`, permisos, RLS y bucket de fotos |
| 2 | `supabase/fase4.sql` | Perfil del negocio, stock, tabla `pedidos`, función `registrar_pedido` y trigger de stock |
| 3 | `supabase/fase4b.sql` | Tabla privada `perfiles` |
| 4 | `supabase/fase5.sql` | Colores del catálogo de cada tienda |
| 5 | `supabase/fase6.sql` | Freno a pedidos falsos: tabla `pedidos_limite`, validación de datos y límites en `registrar_pedido`; borra los pedidos de ejemplo `EJ…` |
| 6 | `supabase/fase7.sql` | Tallas y colores: tabla `variantes` con stock propio, trigger que suma el stock al producto, `registrar_pedido` y descuento de stock por variante; quita permisos de escritura de `anon` en `tiendas` y `productos` |
| 7 | `supabase/fase8.sql` | Aviso por correo al dueño cuando llega un pedido: columna `tiendas.avisar_pedidos`, trigger `pedidos_aviso` (pg_net + API de Brevo, clave en Vault `brevo_api_key`) |
| 8 | `supabase/fase9.sql` | Comprobante de pago: columnas `pedidos.comprobante` y `comprobante_subido`, carpeta privada `comprobantes`, funciones `pedido_para_pago`, `registrar_comprobante`, `comprobante_puede_subir` y aviso por correo |
| 9 | `supabase/fase10.sql` | Número de envío: columnas `pedidos.guia` y `guia_clave`, que el dueño puede editar |
| 14 | `supabase/fase18.sql` | Registro de errores: tabla privada `errores`, funciones `pm_limpiar_texto`, `registrar_error`, `admin_errores`, `admin_borrar_errores`; `admin_totales` con `errores_24h` |
| 15 | `supabase/fase19.sql` | Eliminar mi cuenta: `archivos_de_mi_cuenta()`, `eliminar_mi_cuenta()` (borra el usuario y, en cascada, su tienda, productos, pedidos, ayudantes y perfil) y política para que el dueño borre los comprobantes de su tienda |
| 16 | `supabase/fase20.sql` | `mi_invitacion()`: el panel muestra la invitación de ayudante pendiente según el correo de la cuenta, desde cualquier equipo |
| 17 | `supabase/fase21.sql` | `perfiles` con `dni` y `celular` (validados); `mi_equipo()`: el dueño ve nombre, DNI, correo y celular de sus ayudantes |
| 18 | `supabase/fase22.sql` | `tiendas`: `horario_semana` (7 días, validado con `pm_horario_valido`), `tipo_local` (virtual/fisica), `referencia`, `ubicacion_lat`/`ubicacion_lng` (dentro del Perú) |
| 30 | `supabase/fase34.sql` | El cliente sigue su pedido: `seguimiento_pedido(slug, codigo)` devuelve estado, fechas, total, agencia, ciudad, guía, si tiene comprobante, cuándo se cancelaría solo y lo que pidió. **No devuelve nombre ni celular del cliente ni la clave de recojo.** Mismo freno que `pedido_para_pago` (100 códigos equivocados por hora) |
| 29 | `supabase/fase33.sql` | Historial de stock: tabla `stock_movimientos` (solo lectura para el equipo de la tienda; la escriben los triggers `productos_anotar_stock` y `variantes_anotar_stock` → `pm_anotar_stock()`); el motivo llega por la variable de transacción `pm.motivo` desde `registrar_pedido` y `pedidos_ajustar_stock`; tarea diaria `pedidomayor-limpiar-movimientos` (180 días) |
| 28 | `supabase/fase32.sql` | Pedidos sin pagar se cancelan solos: columnas `tiendas.cancelar_sin_pago_dias` (1 a 30, por defecto 3, `null` = nunca) y `pedidos.cancelado_solo`; función interna `pm_cancelar_sin_pago()` (nadie la llama desde la app); extensión `pg_cron` con la tarea `pedidomayor-cancelar-sin-pago` cada hora (minuto 15); `pedidos_ajustar_stock` quita la marca al reabrir |
| 27 | `supabase/fase31.sql` | Stock apartado al pedir: `registrar_pedido` descuenta el stock en el momento (con `for update` para que dos pedidos a la vez no tomen las mismas unidades), guarda el pedido con `stock_descontado = true`, anota `pidio` en las líneas que no alcanzaron y no aparta dos veces el mismo código; `pedidos_ajustar_stock` aparta en cualquier estado menos `cancelado` y no deja reabrir si ya no alcanza |
| 26 | `supabase/fase30.sql` | Verificación en dos pasos (TOTP de Supabase): `pm_uid()` devuelve el usuario solo si su sesión es `aal2` o no tiene factor verificado; 17 funciones y 4 reglas usan `pm_uid()` en vez de `auth.uid()`; `pm_aal_ok()` (¿falta el código?); `pm_es_admin()` exige `aal2`; `pm_estado_admin()` (`no` / `sin_mfa` / `verificar` / `ok`); regla de lectura "fotos: ver las de mi equipo" (sin ella Supabase no borraba las fotos) |
| 25 | `supabase/fase29.sql` | Prueba de seguridad: `pm_plan_de` solo de uso interno (nadie lo llama desde la app); `pm_mi_plan` (solo responde al equipo) en el control de productos; sin permiso DELETE en `tiendas`; `rls_auto_enable` cerrado a la app; subir fotos con `pm_puede_subir_foto` (solo dueños o ayudantes, en su carpeta, imagen válida, tope por plan); regla `tiendas_slug_libre` con los links reservados |
| 24 | `supabase/fase28.sql` | Herramientas del administrador: tabla privada `cobros` (lo que cada tienda pagó, anotado a mano) con `admin_cobros`, `admin_agregar_cobro`, `admin_borrar_cobro`; tabla privada `historial_admin` (solo se agrega) con `admin_historial` y disparadores que anotan pausas, cambios de plan y errores borrados; `admin_crecimiento(semanas)`; correo a los administradores cuando una tienda pide Pro (`tiendas_pide_pro`) |
| 23 | `supabase/fase27.sql` | El administrador es una cuenta aparte: se quita el rol a cuentas con tienda o equipo; `admins_cuenta_aparte` impide hacer administrador a una cuenta con tienda o que es ayudante; `pm_no_admin` impide que un administrador cree tienda o entre a un equipo |
| 22 | `supabase/fase26.sql` | Auditoría: en `tiendas` cualquiera lee solo las columnas públicas (no `dueno`, `plan*`, `pausada_motivo`, `pausada_en`, `avisar_pedidos`); el dueño y su equipo leen su tienda con `mi_tienda()`; `pm_soy_dueno()` en las reglas de miembros, invitaciones y comprobantes; `pedido_para_pago` se pausa tras 100 códigos equivocados por hora; `registrar_comprobante` 20 por hora por IP; `search_path` fijo en 5 funciones; sin permisos TRUNCATE/TRIGGER/REFERENCES para la app. **Ojo:** una columna nueva en `tiendas` no se puede leer hasta darle permiso |
| 21 | `supabase/fase25.sql` | Seguridad: `pm_ip()` (IP real de Cloudflare), tabla privada `limites`, `pm_exigir_limite`, `limite_api`, disparadores de límite en productos/variantes/tiendas/perfiles/pedidos, límites dentro de 9 funciones, 11 reglas CHECK nuevas y bucket `fotos` solo imágenes de hasta 2 MB |
| 20 | `supabase/fase24.sql` | `registrar_pedido`: hasta 60 pedidos por hora desde la misma conexión (antes 15); siguen 5 por hora por celular y 300 al día por tienda |
| 19 | `supabase/fase23.sql` | Varias sucursales: tabla `sucursales` (pública para leer, hasta 10 por tienda) y `guardar_sucursales(p)` (solo el dueño; copia la primera en `tiendas.direccion`, `referencia` y `ubicacion_*`) |
| 13 | `supabase/fase17.sql` | Varias personas por tienda: tablas `miembros` e `invitaciones`, funciones `pm_tienda_de`, `pm_es_equipo`, `pm_mismo_equipo`, `pm_limite_miembros`, `crear_invitacion`, `cancelar_invitacion`, `quitar_miembro`, `salir_de_tienda`, `ver_invitacion`, `aceptar_invitacion`; reglas de productos, variantes, pedidos, comprobantes y fotos abiertas al equipo |
| 12 | `supabase/fase15.sql` | Planes: columnas `tiendas.plan`, `plan_hasta`, `plan_solicitado`, funciones `pm_plan_de`, `pm_limite_productos`, `pedir_plan_pro`, `admin_cambiar_plan`, trigger `productos_limites_plan`; amplía `admin_tiendas`, `admin_totales` y `tiendas_proteger_pausa` |
| 11 | `supabase/fase14.sql` | Panel de administrador: tabla privada `admins`, columnas `tiendas.pausada`, `pausada_motivo`, `pausada_en`, funciones `pm_es_admin`, `admin_tiendas`, `admin_totales`, `admin_pausar_tienda` y triggers `tiendas_pausa` y `pedidos_tienda_activa` |
| 10 | `supabase/fase13.sql` | Más de un precio por mayor: columna `productos.escalas`, funciones `pm_escalas_validas` y `pm_precio`, y `registrar_pedido` con escalas |
| — | `supabase/ejemplos-textil.sql` | **Opcional, solo pruebas:** stock y 40 pedidos de ejemplo para la tienda `textil` |

## Tablas

### `tiendas` (lectura pública)
| Columna | Tipo | Notas |
|---|---|---|
| id | uuid | PK |
| dueno | uuid | usuario dueño (`auth.users`), **una tienda por usuario** |
| slug | text | link del catálogo, `^[a-z0-9-]{3,40}$`, único |
| nombre | text | 2–60 caracteres |
| descripcion | text | frase bajo el nombre |
| whatsapp | text | `^51[0-9]{9}$` |
| pagos | text[] | ej. Yape, Plin, Transferencia, Contra entrega |
| agencias | text[] | ej. Shalom, Olva Courier, Marvisur… |
| ciudad, direccion, horario | text | opcionales, se muestran al cliente |
| ruc | text | opcional, `^(10|15|17|20)[0-9]{9}$` |
| logo_url | text | URL pública en Storage |
| color_principal, color_acento, color_fondo | text | `#rrggbb` o vacío (= colores de PedidoMayor) |
| estilo_cabecera | text | `degradado` o `solido` |
| avisar_pedidos | boolean | `true` = enviar correo al dueño con cada pedido nuevo (fase 8) |
| creado | timestamptz | |

### `productos`
| Columna | Tipo | Notas |
|---|---|---|
| id, tienda_id | uuid | |
| nombre, categoria | text | |
| precio_menor, precio_mayor | numeric(10,2) | > 0 |
| minimo_mayor | int | ≥ 2, cantidad desde la que aplica el precio por mayor |
| escalas | jsonb | Más precios por mayor: `[{"desde": 50, "precio": 10}, …]`, hasta 3; cada uno desde más unidades y con precio más bajo que el anterior (lo revisa `pm_escalas_validas`). `[]` = solo un precio por mayor |
| foto_url | text | |
| activo | boolean | `false` = oculto del catálogo |
| stock | int | `null` = sin control de stock; ≥ 0 |
| stock_minimo | int | avisar cuando el stock llegue a este número |
| creado | timestamptz | |

### `variantes` (fase 7)
Cada fila es una combinación de talla y/o color de un producto.
| Columna | Tipo | Notas |
|---|---|---|
| id, producto_id | uuid | se borra con el producto |
| talla | text | 1–20 caracteres o vacío |
| color | text | 1–30 caracteres o vacío (al menos uno de los dos) |
| stock | int | `null` = sin control; ≥ 0 |
| orden | int | orden en que se muestran |

Única por `(producto_id, talla, color)`. Si un producto tiene variantes, **su `stock` es la suma de las variantes** (lo mantiene el trigger `variantes_stock`), así el resumen, las alertas y las etiquetas siguen funcionando igual.

### `pedidos` (privada)
| Columna | Tipo | Notas |
|---|---|---|
| id | uuid | |
| codigo | text | `^[A-Z0-9]{6,10}$`, único por tienda |
| tienda_id | uuid | |
| cliente_nombre, cliente_celular, ciudad, agencia, pago | text | **sin DNI** |
| items | jsonb | `[{producto_id, variante_id?, variante?, nombre, cantidad, precio, por_mayor, subtotal}]` (`variante` = ej. `"M · Negro"`) |
| unidades, total, ahorro | | calculados por la base de datos |
| estado | text | `nuevo`, `pagado`, `enviado`, `entregado`, `cancelado` |
| stock_descontado | boolean | control interno del trigger |
| comprobante | text | ruta de la captura del pago en la carpeta privada `comprobantes` (fase 9) |
| comprobante_subido | timestamptz | cuándo la subió el cliente |
| guia | text | N.° de guía u orden de la agencia, 1–40 caracteres (fase 10) |
| guia_clave | text | clave de recojo que da la agencia, 1–20 caracteres (fase 10) |
| creado, actualizado | timestamptz | |

### `perfiles` (privada)
| Columna | Tipo | Notas |
|---|---|---|
| usuario | uuid | PK, = `auth.uid()` |
| nombre | text | nombre del dueño para saludarlo en el panel |
| actualizado | timestamptz | |

## Seguridad (Row Level Security)

| Tabla | Visitante (anon) | Usuario con sesión |
|---|---|---|
| tiendas | leer todas | crear y editar **solo la suya** |
| productos | leer los activos | leer, crear, editar y borrar **solo los de su tienda** (dueño o ayudante) |
| variantes | leer las de productos activos | leer, crear, editar y borrar **solo las de sus productos** |
| pedidos | ❌ nada (solo puede crear vía `registrar_pedido`) | leer los de su tienda y cambiar **solo `estado`, `guia` y `guia_clave`** |
| perfiles | ❌ nada | leer y editar **solo el suyo** |
| miembros | ❌ nada | el dueño ve los de su tienda; el ayudante ve solo su fila. Cambios solo con funciones |
| invitaciones | ❌ nada | solo el dueño ve las de su tienda. Cambios solo con funciones |

Desde la fase 17, "su tienda" en productos, variantes, pedidos y comprobantes significa **la tienda de la que es dueño o ayudante** (`pm_es_equipo`). `tiendas` y `perfiles` siguen siendo solo del dueño.

**Storage — bucket `fotos`:** público para leer; cada usuario solo puede subir y borrar en su carpeta `fotos/<id-de-usuario>/…`.

**Storage — bucket `comprobantes` (fase 9):** **privado**, máximo 3 MB, solo imágenes. Ruta `<id-del-pedido>/<uuid>.jpg`.
- Subir (visitante o usuario): solo si el pedido está **Nuevo**, tiene menos de 7 días y menos de 3 fotos (`comprobante_puede_subir`).
- Ver: solo el dueño de la tienda del pedido (el panel usa enlaces firmados de 10 minutos). Nadie más puede listarlas ni abrirlas.

## Funciones y trigger

### `registrar_pedido(p_slug, p_codigo, p_items, p_cliente) → text`
- `security definer`, ejecutable por visitantes.
- Busca la tienda, recorre los productos (solo activos y de esa tienda), **calcula precios y totales en el servidor** (ignora cualquier precio enviado por el navegador), limita cantidades y textos, e inserta el pedido con estado `nuevo`.
- Si el código ya existe para esa tienda, no duplica ni vuelve a apartar stock (desde la fase 31 responde el mismo código sin hacer nada).
- **Desde la fase 6** también valida los datos del cliente en el servidor: nombre de 5 a 80 letras con nombre y apellido, celular peruano `9XXXXXXXX`, ciudad de 2 a 40 letras, y pago y agencia que la tienda realmente ofrece. No pide más de lo que hay en stock.
- **Desde la fase 7:** si el producto tiene tallas/colores, cada línea debe traer `variante_id` (si no, se ignora) y no se pide más que el stock de esa variante. El **precio por mayor se calcula con el total de unidades del producto** sumando todas sus tallas y colores (ej. 6 S + 6 M = 12 → precio por mayor).
- **Desde la fase 13:** el precio por unidad sale de `pm_precio(menor, mayor, minimo, escalas, unidades)`: precio por menor si no llega al mínimo; si llega, el de la escala más alta alcanzada (o el precio por mayor).
- **Desde la fase 31:** **aparta el stock al guardar el pedido** (lo resta en el momento y marca `stock_descontado = true`). Bloquea cada producto/talla mientras guarda (`for update`), así dos pedidos simultáneos no toman las mismas unidades. Si el cliente pidió más de lo que quedaba, la línea lleva `cantidad` = lo que había y `pidio` = lo que quería (también con `cantidad` 0). Si no queda nada de ninguna línea: `pedido vacío` y no se guarda.
- **Límites:** máximo 5 pedidos por celular por tienda en 1 hora, 15 por conexión en 1 hora y 300 por tienda al día. Si se pasa, responde `demasiados pedidos, intenta más tarde`.

### `pedidos_limite` (privada, solo interna)
- Guarda `tienda_id`, `celular`, `ip_huella` y la hora de cada pedido, **solo por 24 horas** (se borra sola).
- `ip_huella` es un resumen SHA‑256 irreversible de la conexión: no se guarda la IP.
- Nadie la puede leer desde la app (sin permisos para `anon` ni `authenticated`); solo la usa la función.

### Trigger `pedidos_stock` → `pedidos_ajustar_stock()`
- Se ejecuta antes de cambiar `estado`.
- **Desde la fase 31:** el stock está apartado mientras el pedido **no esté cancelado** (`nuevo`, `pagado`, `enviado`, `entregado`).
- Al pasar a `cancelado`: **devuelve** las cantidades.
- Al salir de `cancelado` (Reabrir) o al avanzar un pedido viejo que aún no tenía nada apartado: **resta** las cantidades. Si se está reabriendo y ya no alcanza, falla con `sin stock para reabrir: <productos>` y el pedido sigue cancelado.
- Solo afecta productos con stock controlado (`stock is not null`).
- Si la línea tiene `variante_id`, mueve el stock **de esa variante** (y el trigger `variantes_stock` actualiza el total del producto).

### Tarea `pedidomayor-cancelar-sin-pago` (pg_cron, fase 32) → `pm_cancelar_sin_pago()`
- Corre **cada hora, al minuto 15**, dentro de la base (no depende de Vercel).
- Cancela los pedidos `nuevo` **sin comprobante** cuya tienda tiene `cancelar_sin_pago_dias` y que tienen más de esos días. Los marca `cancelado_solo = true`; el trigger `pedidos_stock` devuelve su stock.
- Ver o pausar la tarea: Supabase → **Integrations → Cron** (o `select * from cron.job;` y `select * from cron.job_run_details order by start_time desc limit 20;`).

### Historial de stock (fase 33) → `stock_movimientos`
- Cada cambio de `stock` en `productos` (sin tallas) o en `variantes` deja una fila: producto, talla/color, antes, después, cambio, motivo (`pedido`, `cancelado`, `cancelado_solo`, `reabierto`, `pagado`, `ajuste`), código del pedido y quién lo hizo (`usuario`, `usuario_nombre`).
- En productos con tallas no se anota el total (ya se anota cada talla).
- Solo `select` para el equipo de la tienda (`pm_es_equipo`); nadie puede insertar, cambiar ni borrar desde la app. Se borra solo a los 180 días (cron diario 4:30 a. m. de Perú).

### Trigger `pedidos_aviso` → `pedidos_avisar()` (fase 8)
- Después de insertar un pedido, si la tienda tiene `avisar_pedidos`, envía un correo al dueño (su correo de `auth.users`) con el detalle del pedido, usando `net.http_post` hacia la API de Brevo.
- La clave se lee de **Supabase Vault** (`brevo_api_key`); nunca está en el código ni en Vercel. Si falta o Brevo falla, **el pedido se guarda igual** (solo deja un aviso en el registro).
- Remitente: el correo verificado en Brevo (`floraapaza.contacto@gmail.com`). Brevo gratis permite 300 correos al día en total.
- Ver envíos: `select status_code, content, created from net._http_response order by created desc limit 10;` (201 = enviado).

### Comprobante de pago (fase 9)
- `pedido_para_pago(slug, codigo)`: lo mínimo para la página `/<tienda>/pago/<codigo>` (id, total, unidades, estado, forma de pago y si se puede subir). **No devuelve datos del cliente.**
- `seguimiento_pedido(slug, codigo)` (fase 34): lo que ve el cliente en esa misma página: estado, guía, fechas y productos. Sin nombre, celular ni `guia_clave` (la clave para recoger solo va por WhatsApp). Un código equivocado cuenta para el mismo freno de 100 por hora.
- `registrar_comprobante(slug, codigo, ruta)`: después de subir la foto, comprueba que exista y sea de ese pedido, y la anota en `pedidos.comprobante`.
- Trigger `pedidos_aviso_comprobante`: envía un correo al dueño cuando llega un comprobante (misma clave de Brevo de la fase 8, respeta `avisar_pedidos`).

### Administración (fase 14)
- `admins` (privada): usuarios administradores. Sin permisos para `anon` ni `authenticated`. **Debe ser una cuenta aparte, sin tienda ni equipo** (fase 27: la base lo exige). Crear la cuenta en /entrar, confirmar el correo, NO crear tienda, y agregarla a mano en el SQL Editor:
  `insert into public.admins (usuario) select id from auth.users where email = 'CORREO' on conflict do nothing;`
- `pm_es_admin()`: ¿el usuario con sesión es administrador? (solo `authenticated`).
- `admin_tiendas()` y `admin_totales()`: números por tienda y generales (correo del dueño, productos, pedidos, ventas). **No devuelven datos de los clientes de las tiendas.** Fallan con `sin permiso` si no eres administrador.
- `admin_pausar_tienda(tienda, pausar, motivo)`: pausa o reactiva. Una tienda pausada no muestra su catálogo y el trigger `pedidos_tienda_activa` rechaza pedidos nuevos (`tienda pausada`).
- Trigger `tiendas_pausa`: el dueño no puede cambiar `pausada`, `pausada_motivo` ni `pausada_en` (al crear una tienda quedan en falso/vacío).

### Planes (fase 15)
- `tiendas.plan` (`gratis` o `pro`), `plan_hasta` (`null` = sin fin) y `plan_solicitado` (el dueño pidió Pro). El dueño no puede cambiarlos (trigger `tiendas_pausa`); solo `pedir_plan_pro()` y `admin_cambiar_plan()`.
- `pm_plan_de(tienda)`: plan vigente; un Pro vencido cuenta como Gratis (no se borra nada).
- Trigger `productos_limites_plan` (solo para la app): Gratis hasta **30** productos (contando los ocultos) y sin precios por mayor extra; Pro hasta **2000**. Si un producto ya tenía escalas y la tienda vuelve a Gratis, se mantienen pero no se pueden cambiar.
- No hay cobros dentro de la app: el administrador activa el plan Pro a mano.

### Herramientas del administrador (fase 28)
- `cobros` (privada, sin permisos para la app): tienda, monto (0 a 100 000), medio (Yape, Plin, Transferencia, Efectivo, Otro), fecha (no futura), nota. Si la tienda se borra, el cobro queda con su nombre. Solo por `admin_cobros()`, `admin_agregar_cobro(tienda, monto, medio, fecha, nota)` (60 por hora) y `admin_borrar_cobro(id)`.
- `historial_admin` (privada): se agrega sola y nadie la edita ni borra. Anota pausas/reactivaciones y cambios de plan (disparador `historial_tiendas`), cobros anotados o borrados y errores borrados (`historial_errores`). Se lee con `admin_historial()` (últimas 500).
- `admin_crecimiento(semanas)`: por semana (lunes a domingo, hora de Lima) tiendas nuevas, pedidos, ventas y lo cobrado.
- Disparador `tiendas_pide_pro`: la primera vez que una tienda pide Pro, correo (Brevo) a todos los administradores.

### Equipo: varias personas por tienda (fase 17)
- `miembros(tienda_id, usuario, correo, creado)`: ayudantes de una tienda. Una persona ayuda en **una sola** tienda (`unique(usuario)`) y quien ya es dueño o ayudante no puede crear otra tienda.
- `invitaciones(id, tienda_id, correo, codigo, creado, expira)`: código de 64 caracteres, vence a los **7 días**; una por correo y tienda.
- `pm_es_equipo(tienda)`: ¿el usuario con sesión es dueño o ayudante de esa tienda? (para visitantes da falso). `pm_tienda_de(usuario)`: su tienda como dueño o ayudante.
- `crear_invitacion(correo) → código`: solo el dueño; no su propio correo ni alguien que ya está. Cuenta ayudantes + invitaciones pendientes contra el límite: Gratis **1**, Pro **5** (`pm_limite_miembros`).
- `ver_invitacion(código)`: tienda, correo y si sigue vigente (para la página `/unirse/<código>`; la usa también el visitante).
- `aceptar_invitacion(código)`: exige sesión con **el mismo correo** invitado, que no tenga tienda y que haya cupo. Borra la invitación al usarla.
- `cancelar_invitacion(id)`, `quitar_miembro(usuario)` (dueño) y `salir_de_tienda()` (ayudante).
- Fotos: cada uno sube a su carpeta; se pueden borrar las fotos de cualquiera del mismo equipo (`pm_mismo_equipo`), para cambiar la foto de un producto.

### Registro de errores (fase 18)
- `errores` (privada, sin permisos para la app): origen (`navegador` o `servidor`), mensaje, ruta, detalle, navegador, usuario, `veces`, `primero`, `ultimo`.
- `registrar_error(...)`: lo puede llamar cualquiera (también visitantes). Borra correos y números de 7+ dígitos (`pm_limpiar_texto`), quita lo que va después de `?` en la ruta, junta el mismo error de las últimas 24 h sumando `veces`, guarda como máximo 60 por minuto y borra los de más de 30 días.
- `admin_errores()` y `admin_borrar_errores(id)`: solo administradores.

### Pruebas
`supabase/pruebas.sql` revisa precios, límites y permisos como visitante, dueño, ayudante y otra persona, y deshace todo al final. Resultado esperado: `PRUEBAS OK (N)`.

## Consultas útiles

```sql
-- Borrar los pedidos de ejemplo
delete from public.pedidos where codigo like 'EJ%';

-- Productos por reponer de una tienda
select nombre, stock, stock_minimo from public.productos
where tienda_id = (select id from public.tiendas where slug = 'textil')
  and stock is not null and stock <= stock_minimo
order by stock;
```
