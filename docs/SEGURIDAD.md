# Seguridad

Resumen de cómo PedidoMayor protege las cuentas de los negocios y los datos de sus clientes.

## Cuentas (entrar y registrarse)

| Protección | Dónde | Detalle |
|---|---|---|
| Contraseña mínima | Supabase + página | Al menos **8 caracteres con letras y números**. Supabase rechaza en el servidor las que no cumplen (aunque alguien se salte la página). |
| Contraseñas comunes | Página | Se rechazan contraseñas muy usadas (`12345678`, `password`, `peru2025`…) y las que contienen el usuario del correo. |
| Medidor de seguridad | Página | Muestra si la contraseña es débil, aceptable, buena o muy segura mientras se escribe. |
| Confirmar contraseña | Página | Al registrarse y al cambiarla se escribe dos veces. |
| Límite de intentos | Página + Supabase | Tras 5 intentos fallidos se bloquea el formulario 30 s, luego 60 s, 120 s… (máx. 15 min). Supabase además limita intentos por IP. |
| Mensajes que no revelan cuentas | Página | No se dice si un correo está registrado o no (al entrar, registrarse ni recuperar). |
| Campo trampa anti‑robots | Página | Un campo invisible; si un robot lo llena, el registro se ignora. |
| Aviso de Bloq Mayús | Página | Evita fallos por mayúsculas activadas. |
| Cambiar contraseña | Panel | Pide la **contraseña actual** antes de poner una nueva. |
| Cerrar sesión en todos los equipos | Panel → Perfil | Cierra todas las sesiones abiertas (útil si se entró desde una cabina u otro celular). |
| Recuperar contraseña | Página | Un enlace por minuto desde el mismo navegador; mismo mensaje exista o no la cuenta. |
| Enlaces de correo | Servidor | `/auth/confirmar` solo redirige a rutas internas (evita redirecciones a sitios falsos). |

## Datos

- **Row Level Security** en todas las tablas: cada negocio solo ve y edita lo suyo. Detalle en [BASE_DE_DATOS.md](BASE_DE_DATOS.md).
- **Precios calculados en el servidor** al registrar un pedido; el navegador no puede cambiarlos.
- El dueño solo puede cambiar el **estado** de un pedido, no el total ni los productos.
- **DNI del cliente:** no se guarda; solo va en el mensaje de WhatsApp.
- **Datos privados del dueño** (su nombre) en una tabla aparte que nadie más puede leer.
- **Colores del catálogo:** la base de datos solo acepta códigos `#rrggbb` y la app revisa que los textos se lean bien.

## Cabeceras de seguridad (todas las páginas)

Definidas en `next.config.ts`:

| Cabecera | Para qué |
|---|---|
| `X-Frame-Options: DENY` y `frame-ancestors 'none'` | Nadie puede meter la app dentro de otra página (clickjacking). |
| `X-Content-Type-Options: nosniff` | El navegador no “adivina” tipos de archivo. |
| `Referrer-Policy: strict-origin-when-cross-origin` | No se envían rutas internas a otros sitios. |
| `Strict-Transport-Security` | Siempre HTTPS. |
| `Permissions-Policy` | Bloquea cámara, micrófono, ubicación y pagos del navegador. |
| `base-uri`, `form-action`, `object-src` | Limitan inyecciones de código. |
| `Cache-Control: no-store` en `/panel` | El panel con datos privados no queda guardado en el navegador. |

## Pedidos falsos o masivos (fase 6)

- La función `registrar_pedido` vuelve a revisar en el servidor todos los datos del cliente (aunque alguien salte el formulario).
- Límites: 5 pedidos por celular por tienda en 1 hora, 15 por conexión en 1 hora, 300 por tienda al día.
- La conexión se guarda solo como huella irreversible (SHA‑256) y se borra a las 24 horas.
- En **Pedidos**, los pedidos *Nuevo* con más de 2 días se marcan para que el dueño confirme con el cliente antes de separar mercadería.
- La tienda de demostración no registra pedidos ni abre WhatsApp.

## Permisos de visitantes (fase 7)
- Supabase da por defecto todos los permisos de tabla a `anon` y `authenticated`; RLS los frena, pero igual se quitaron: los visitantes **solo leen** `tiendas`, `productos` y `variantes`.
- `variantes` solo la editan los dueños del producto (RLS con la tienda del producto).

## Avisos por correo (fase 8)
- La clave de Brevo vive en **Supabase Vault**, cifrada; solo la lee la función del trigger. No está en el código, en GitHub ni en Vercel.
- La clave es **restringida**: solo puede enviar correos transaccionales (no ve contactos ni la cuenta).
- Los textos del cliente se escapan antes de ponerlos en el HTML del correo.

## Comprobantes de pago (fase 9)
- Carpeta **privada**: no hay enlace público; el panel usa enlaces firmados que vencen en 10 minutos.
- Solo se puede subir a pedidos **Nuevos** de los últimos 7 días, con ruta `<id-del-pedido>/<uuid>.jpg`, máximo 3 fotos y 3 MB cada una (la foto se achica en el celular antes de subirla).
- La página de pago no muestra datos del cliente (solo código, total y forma de pago) y no se indexa en buscadores.
- Se recuerda al dueño que una captura se puede falsificar: debe confirmar el dinero en su Yape, Plin o banco.

## Administración (fase 14)
- La página `/admin` solo existe para los usuarios de la tabla privada `admins`; para el resto responde 404.
- El administrador ve números por tienda y el correo del dueño, nunca los datos de los clientes de cada tienda.
- Solo el administrador puede pausar o reactivar una tienda (la base de datos lo impide aunque el dueño lo intente directo).

## Ayudantes (fase 17)
- Cada ayudante entra con **su propia cuenta**; nadie comparte contraseña.
- La invitación solo funciona con el correo invitado, vence a los 7 días y sirve una vez. Si el enlace llega a otra persona, no puede usarlo.
- El ayudante puede ver y atender pedidos (con comprobantes), productos y clientes. **No** puede cambiar los datos del negocio, el diseño, el plan ni el equipo, ni ver los datos privados del dueño (`perfiles`). La base de datos lo impide aunque intente llamarla directo.
- El dueño quita a un ayudante cuando quiera y pierde el acceso al instante.
- Probado en la base de datos (dentro de una transacción que se deshizo): invitar, aceptar con otro correo (rechazado), acceso antes y después, intentos de editar la tienda, crear otra tienda o invitar (rechazados), quitar y catálogo público intacto.

## Registro de errores (fase 18)
- Los errores se guardan en nuestra propia base de datos, no en un servicio externo.
- Antes de guardarlos se borran correos y números largos (DNI, celular), y de la dirección de la página se quita todo lo que va después de `?`. Se borran solos a los 30 días.
- Cualquiera puede reportar un error, pero solo el administrador puede leerlos. Hay un límite de 60 por minuto para que nadie llene la tabla.

## Pruebas de permisos
- `supabase/pruebas.sql` comprueba en cada cambio (GitHub Actions) que un visitante no lee pedidos, perfiles, administradores ni errores; que el dueño no cambia su plan ni pausa su tienda; y los límites del ayudante. No guarda nada.

## App instalable (fase 16)
- El service worker (`public/sw.js`) solo guarda la página “Sin conexión” y un ícono. No guarda pedidos, el panel ni datos de clientes: todo lo demás va directo a la red.

## Enlaces de correo

`/auth/confirmar` solo redirige a rutas internas simples (`/^\/(?!\/)[\w\-/]*$/`): rechaza `//otro.com`, `/\otro.com`, direcciones completas y parámetros, para que nadie use los enlaces de PedidoMayor para mandar a otra página.

## Legal

- `/terminos` y `/privacidad` (Ley N.° 29733 de Protección de Datos Personales). Al registrarse hay que aceptarlos.
- No se guarda el DNI del cliente. No hay cookies de publicidad.
- El correo de contacto se configura en `src/lib/legal.ts` (`CORREO_CONTACTO`).
- **Eliminar mi cuenta** (Perfil): pide la contraseña y escribir ELIMINAR. Borra fotos y comprobantes (API de Storage) y luego la cuenta con `eliminar_mi_cuenta()`, que solo puede borrar la cuenta de quien la llama.
- Términos §5: no cobramos, así que no hay reembolsos; los de cada compra los ve la tienda. El total del catálogo avisa que el envío va aparte.
- Accesibilidad: todas las imágenes con texto alternativo, foco visible con teclado y revisión de legibilidad de colores en Diseño.
- Los textos son una base: conviene que los revise un abogado antes del lanzamiento.

## Configuración en Supabase

- **Confirm email: ON**, con SMTP de Brevo (plan gratis, 300 correos/día; remitente PedidoMayor). Plantillas en español de `supabase/correos/`.

Authentication → Sign In / Providers → Email:
- *Minimum password length:* **8**
- *Password requirements:* **Letters and digits**

## Pendiente antes del lanzamiento real

- Opcional: verificación en dos pasos (MFA) para los dueños.
- *Prevent use of leaked passwords* solo está en planes de pago de Supabase (no se usa).
