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

## Fase 4 — Panel del negocio (actual)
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

## Pendientes
- [ ] Borrar los pedidos de ejemplo antes del uso real.
- [ ] Activar *Confirm email* con un SMTP gratuito (Brevo / Resend).
- [ ] Conectar el repositorio de GitHub a Vercel para publicar con cada push.
- [ ] Exportar pedidos a Excel.
- [ ] Notificación al dueño cuando llega un pedido nuevo.
- [ ] Verificación en dos pasos (MFA) para los dueños.
