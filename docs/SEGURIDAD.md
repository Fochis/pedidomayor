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

## Configuración en Supabase

Authentication → Sign In / Providers → Email:
- *Minimum password length:* **8**
- *Password requirements:* **Letters and digits**

## Pendiente antes del lanzamiento real

- Activar **Confirm email** con un SMTP gratuito (Brevo o Resend), para verificar que cada correo es real.
- Opcional: verificación en dos pasos (MFA) para los dueños.
- *Prevent use of leaked passwords* solo está en planes de pago de Supabase (no se usa).
