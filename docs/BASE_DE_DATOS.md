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
| creado | timestamptz | |

### `productos`
| Columna | Tipo | Notas |
|---|---|---|
| id, tienda_id | uuid | |
| nombre, categoria | text | |
| precio_menor, precio_mayor | numeric(10,2) | > 0 |
| minimo_mayor | int | ≥ 2, cantidad desde la que aplica el precio por mayor |
| foto_url | text | |
| activo | boolean | `false` = oculto del catálogo |
| stock | int | `null` = sin control de stock; ≥ 0 |
| stock_minimo | int | avisar cuando el stock llegue a este número |
| creado | timestamptz | |

### `pedidos` (privada)
| Columna | Tipo | Notas |
|---|---|---|
| id | uuid | |
| codigo | text | `^[A-Z0-9]{6,10}$`, único por tienda |
| tienda_id | uuid | |
| cliente_nombre, cliente_celular, ciudad, agencia, pago | text | **sin DNI** |
| items | jsonb | `[{producto_id, nombre, cantidad, precio, por_mayor, subtotal}]` |
| unidades, total, ahorro | | calculados por la base de datos |
| estado | text | `nuevo`, `pagado`, `enviado`, `entregado`, `cancelado` |
| stock_descontado | boolean | control interno del trigger |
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
| productos | leer los activos | leer, crear, editar y borrar **solo los de su tienda** |
| pedidos | ❌ nada (solo puede crear vía `registrar_pedido`) | leer los de su tienda y cambiar **solo la columna `estado`** |
| perfiles | ❌ nada | leer y editar **solo el suyo** |

**Storage — bucket `fotos`:** público para leer; cada usuario solo puede subir y borrar en su carpeta `fotos/<id-de-usuario>/…`.

## Funciones y trigger

### `registrar_pedido(p_slug, p_codigo, p_items, p_cliente) → text`
- `security definer`, ejecutable por visitantes.
- Busca la tienda, recorre los productos (solo activos y de esa tienda), **calcula precios y totales en el servidor** (ignora cualquier precio enviado por el navegador), limita cantidades y textos, e inserta el pedido con estado `nuevo`.
- Si el código ya existe para esa tienda, no duplica (`on conflict do nothing`).
- **Desde la fase 6** también valida los datos del cliente en el servidor: nombre de 5 a 80 letras con nombre y apellido, celular peruano `9XXXXXXXX`, ciudad de 2 a 40 letras, y pago y agencia que la tienda realmente ofrece. No pide más de lo que hay en stock.
- **Límites:** máximo 5 pedidos por celular por tienda en 1 hora, 15 por conexión en 1 hora y 300 por tienda al día. Si se pasa, responde `demasiados pedidos, intenta más tarde`.

### `pedidos_limite` (privada, solo interna)
- Guarda `tienda_id`, `celular`, `ip_huella` y la hora de cada pedido, **solo por 24 horas** (se borra sola).
- `ip_huella` es un resumen SHA‑256 irreversible de la conexión: no se guarda la IP.
- Nadie la puede leer desde la app (sin permisos para `anon` ni `authenticated`); solo la usa la función.

### Trigger `pedidos_stock` → `pedidos_ajustar_stock()`
- Se ejecuta antes de cambiar `estado`.
- Al pasar a `pagado`, `enviado` o `entregado` (la primera vez): **resta** las cantidades del stock (nunca baja de 0).
- Al volver a `nuevo` o `cancelado`: **devuelve** las cantidades.
- Solo afecta productos con stock controlado (`stock is not null`).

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
