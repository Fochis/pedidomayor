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
- El administrador es una **cuenta aparte** (fase 27): no puede tener tienda ni ser ayudante, y una cuenta con tienda o equipo no puede ser administrador (lo impide la base). Si entra a `/panel`, va directo a `/admin`. Así una tienda (de ejemplo o real) nunca tiene permisos de administración.
- El administrador ve números por tienda y el correo del dueño, nunca los datos de los clientes de cada tienda.
- Cobros e historial (fase 28) están en tablas sin permisos para la app; solo se leen con funciones que revisan `pm_es_admin()`. El historial no se puede editar ni borrar: queda constancia de cada pausa, cambio de plan y cobro.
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

## Revisión de seguridad (fase 25)

### Rutas del servidor
| Ruta | Quién puede | Validación | Límite |
|---|---|---|---|
| `GET /api/ubicacion` | con sesión | link solo de Google (máx. 2000 caracteres, sigue solo dominios de Google), punto dentro del Perú | 60 por IP y 30 por usuario cada 10 min |
| `POST /api/refrescar` | con sesión; `slug` ajeno solo el administrador | slug `[a-z0-9-]` | 240 por IP y 120 por usuario cada 10 min |
| `POST /salir` | cualquiera (solo cierra la sesión propia) | solo desde nuestra página | — |
| `GET /auth/confirmar` | pública (enlace del correo) | código de un solo uso; destino solo interno (`destinoSeguro`) | el de Supabase Auth |
| `GET /api/salud` | pública a propósito (cron); no muestra datos | — | 10 por IP por minuto |
| `GET /fotos/…` | pública (fotos del catálogo) | solo `<uuid>/<nombre>.jpg/png/webp` del bucket público | 600 por IP por minuto (lo que está en caché no cuenta) |
| `GET /[slug]/manifest.webmanifest`, `/[slug]/icono/[tam]` | públicas | slug `[a-z0-9-]`, tamaño 192 o 512 | caché de la CDN |

Las rutas que cambian algo (`POST`) revisan que la petición venga de nuestra página (`Origin` y `Sec-Fetch-Site`) para evitar CSRF.

### CORS
- Ninguna ruta envía `Access-Control-Allow-Origin`: otras webs no pueden leer nuestras respuestas desde el navegador (el preflight `OPTIONS` responde sin permisos). `/api/*` lleva además `Cross-Origin-Resource-Policy: same-origin` y `no-store`.
- La API de Supabase acepta cualquier origen (no se puede cambiar y es normal): la llave `anon` es pública y lo que protege los datos son las reglas RLS y las funciones.

### Límites (rate limiting)
- Tabla privada `limites` y `pm_exigir_limite(acción, máximo, segundos)`: cuenta **por usuario** (si hay sesión) y **por IP** (huella, no se guarda la IP).
- La IP se toma de `cf-connecting-ip` (la pone Cloudflare). Antes se usaba el primer valor de `x-forwarded-for`, que **el cliente podía falsificar** para saltarse el límite de pedidos: corregido.
- Funciones con límite: invitar, cancelar invitación, aceptar invitación, quitar ayudante, salir de la tienda, sucursales, pedir Pro, registrar error, eliminar cuenta; pedidos ya tenían (5/h por celular, 60/h por IP, 300/día por tienda).
- Escrituras directas: productos (120 altas, 600 cambios, 120 bajas por hora), variantes (1500/h), tiendas (3 nuevas al día, 200 cambios/h), perfiles (60/h), pedidos (1000 cambios/h).
- Entrar y registrarse: límites de Supabase Auth (30 cada 5 min por IP, 30 correos por hora) y aviso en la página tras 3 fallos.

### Validación en la base
Además de los formularios, la base rechaza: logo o foto que no sea de nuestro bucket, formas de pago o agencias fuera de la lista, descripción > 300, categoría > 40, datos de pedido fuera de formato, textos de error demasiado largos. El bucket público `fotos` solo acepta JPG, PNG o WEBP de hasta 2 MB (antes aceptaba cualquier archivo).

### Sesiones
- Token de acceso de 1 hora; el de renovación rota en cada uso y Supabase detecta si alguien reusa uno robado (intervalo 10 s).
- Supabase gratis **no** tiene cierre por inactividad ni duración máxima: la sesión duraría para siempre. Por eso el panel y la administración cierran la sesión tras **12 horas sin uso** (`CierreInactividad`).
- Cierre en todos los equipos: Perfil → "Cerrar sesión en todos los equipos".
- El servidor usa `getUser()` (valida el token con Supabase), nunca `getSession()`.
- Las cookies de sesión de Supabase se pueden leer desde JavaScript (así funciona `@supabase/ssr`): un XSS podría robarlas. React escapa todo el texto y no usamos `dangerouslySetInnerHTML`.
- Activado (4/12/2026) en Supabase → Authentication → Email: **Secure password change**: para cambiar la contraseña la sesión debe tener menos de 24 h; si no, Supabase pide confirmar por correo. Nuestra pantalla "Cambiar contraseña" pide la contraseña actual y vuelve a entrar antes de cambiarla, así que sigue funcionando igual; el enlace de "¿Olvidaste tu contraseña?" crea una sesión nueva, también funciona.

## Arreglos de la auditoría (fase 26)
- **Datos internos de las tiendas:** cualquiera podía leer el id del dueño, el plan, si pidió Pro y el motivo de pausa. Ahora `anon` y `authenticated` solo tienen permiso en las columnas públicas; el panel usa `mi_tienda()` (dueño o ayudante). Si se agrega una columna pública a `tiendas`, hay que darle permiso de lectura (ver `fase26.sql`).
- **CSP** (`next.config.ts`): `default-src 'self'`; scripts solo propios (`'unsafe-inline'` lo necesita Next.js); imágenes propias y de `*.supabase.co`; conexiones a Supabase; iframes solo de OpenStreetMap; `frame-ancestors 'none'`, `object-src 'none'`.
- **Cookies** de sesión con `Secure` en producción (`opcionesCookies` en `src/lib/supabase/cliente.ts`), además de `SameSite=Lax`.
- **Ver pedido para pagar:** 30 intentos cada 10 min por conexión en la página y, en la base, pausa de 1 hora para esa tienda tras 100 códigos equivocados.
- **Subir comprobante:** 20 por hora por conexión.
- `search_path` fijo en `pm_horario_valido`, `pm_html`, `pm_limite_miembros`, `pm_limite_productos`, `pm_limpiar_texto`; quitados TRUNCATE/TRIGGER/REFERENCES a `anon` y `authenticated`.

## Prueba de seguridad (fase 29, 4/12/2026)
Ataques a la app publicada sin cuenta y a la base con cada rol (scripts fuera del repositorio; todo dentro de transacciones que se deshacen, sin crear pedidos ni correos). Todo bloqueado salvo lo que se arregló:
- **Plan de cualquier tienda** visible con `pm_plan_de`: ahora solo de uso interno; el control de productos usa `pm_mi_plan` (solo el equipo).
- **Fotos**: antes cualquier cuenta, aunque no tuviera tienda, podía subir imágenes a su carpeta sin límite. Ahora `pm_puede_subir_foto`: solo dueño o ayudante, en su propia carpeta, nombre de imagen válido y tope de `2 × productos del plan + 20` fotos.
- **Links reservados** (`admin`, `panel`, `fotos`…): además del formulario, la base los rechaza (`tiendas_slug_libre`). Si se agrega una ruta nueva en `src/app`, sumarla a `SLUGS_RESERVADOS` (db.ts) y a esa regla.
- Quitado el permiso DELETE en `tiendas` y la ejecución de `rls_auto_enable` para la app.
- Revisado y bien: redirecciones solo internas, `/api/ubicacion` solo sigue links de Google, sin `dangerouslySetInnerHTML`, correos con todo el texto escapado (`pm_html`), sin secretos en el JavaScript público, sin mapas de código.

## Verificación en dos pasos (fase 30)
- MFA **TOTP** de Supabase (gratis). Componentes: `src/lib/dosPasos.ts`, `src/components/DosPasos.tsx`, `CampoCodigo.tsx`, página `/entrar/verificar`.
- **En la base:** `pm_uid()` reemplaza a `auth.uid()` en las funciones y reglas que actúan como el usuario. Si la persona tiene un factor verificado y su sesión es `aal1` (solo contraseña), `pm_uid()` es `null`: para la base no entró. Se dejan con `auth.uid()` solo `pm_exigir_limite`, `pm_limite_escrituras`, `limite_api`, `registrar_error` y `pm_anotar_admin` (cuentan límites o anotan quién hizo algo).
- **Administrador:** `pm_es_admin()` exige `aal2`. Sin factor, `/admin` lo manda a **/admin/seguridad** a activarlo; con factor pero sin código, a `/entrar/verificar`.
- **En la app:** después de la contraseña, si `getAuthenticatorAssuranceLevel()` dice que falta el código, va a `/entrar/verificar`. El panel, `/nueva-clave` y las páginas de administración también lo revisan en el servidor. Cambiar contraseña y eliminar cuenta piden el código además de la contraseña.
- **Si alguien pierde su celular** (y su clave de respaldo): comprobar que es la persona dueña de la cuenta (por su correo) y en Supabase → SQL Editor correr `delete from auth.mfa_factors where user_id = '<id de la cuenta>';`. Al volver a entrar, solo le pedirá la contraseña y puede activarla otra vez.
- **Fotos:** Supabase solo borra un archivo si la cuenta también lo puede "ver" por la API. Faltaba la regla de lectura en `fotos` y por eso las fotos reemplazadas o de productos borrados se quedaban. Ahora "fotos: ver las de mi equipo".

## Pendiente antes del lanzamiento real

- *Prevent use of leaked passwords* solo está en planes de pago de Supabase (no se usa).
