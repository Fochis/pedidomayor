# PedidoMayor

> Catálogo mayorista con pedidos por WhatsApp para negocios de todo el Perú.
> **Aplicación en desarrollo.**

PedidoMayor permite que un negocio mayorista publique su catálogo con **precio por menor y precio por mayor**, reciba pedidos ordenados por **WhatsApp**, cobre por **Yape / Plin / transferencia** y envíe por **agencia** (Shalom, Olva, Marvisur, Cruz del Sur, etc.). El dueño tiene un **panel** con resumen de ventas, pedidos, stock de almacén y perfil del negocio.

🔗 Demo: https://pedidomayor.vercel.app · Tienda de ejemplo: https://pedidomayor.vercel.app/textiles-ejemplo

---

## Funcionalidades

**Para el cliente (catálogo público `/<tienda>`)**
- Productos por categoría, con foto, precio por menor y por mayor (desde N unidades).
- El precio por mayor se aplica solo al llegar a la cantidad mínima, y muestra cuánto ahorra.
- **Tallas y colores** con stock propio por combinación; el precio por mayor cuenta todas las tallas juntas (docena surtida).
- Respeta el stock: productos agotados no se pueden pedir y no se puede pedir más de lo disponible.
- Formulario de envío: nombre y apellido, DNI, celular, ciudad, agencia y forma de pago (con validación).
- Cada negocio muestra su catálogo con **sus propios colores**.
- Abre WhatsApp con el pedido ya escrito y un código de pedido (ej. `N.° 7KQ2XM`).
- El pedido se guarda en la base de datos para el panel del dueño (el DNI **no** se guarda).

**Para el dueño (panel `/panel`)**
- **Resumen:** ventas de 30 días con comparación vs. el mes anterior, pedidos por atender, ticket promedio, unidades vendidas, gráfico de ventas por día, productos más vendidos, ciudades de los clientes, últimos pedidos y alertas de stock.
- **Aviso por correo** con el detalle de cada pedido nuevo (se puede apagar en Perfil).
- **Número de envío:** guía y clave de recojo de la agencia, incluidas en el mensaje al cliente.
- **Comprobante de pago:** el cliente sube la captura de su Yape/Plin y el dueño la ve en Pedidos (carpeta privada).
- **App instalable (PWA):** el dueño instala su panel y los clientes instalan el catálogo de la tienda en su celular, sin tienda de apps.
- **Calidad:** pruebas automáticas de la app y de los permisos de la base de datos en cada cambio, y registro propio de errores visible en `/admin/errores`.
- **Eliminar mi cuenta:** desde Perfil, con contraseña; borra la tienda, fotos, pedidos y comprobantes (derecho de cancelación).
- **Equipo:** el dueño invita ayudantes con su propia cuenta (1 en Gratis, 5 en Pro) para atender pedidos y productos.
- **Planes:** Gratis (30 productos) y Pro (2000 productos y más precios por mayor), activado por el administrador; sin cobros en la app.
- **Administración:** página `/admin` con todas las tiendas, sus números y la opción de pausarlas.
- **Más de un precio por mayor:** hasta 3 precios extra por cantidad (ej. 50+ y 100+), con aviso de cuánto falta para el siguiente.
- **Exportar a Excel:** pedidos por rango de fechas (resumen, pedidos y detalle), clientes e inventario.
- **Clientes:** lista armada desde los pedidos, con frecuentes, clientes por recuperar, mensaje de WhatsApp con su nombre y copiar números.
- **Pedidos:** filtro por estado, búsqueda, detalle, cambio de estado (Nuevo → Pagado → Enviado → Entregado / Cancelado) y botón para escribir al cliente por WhatsApp.
- **Productos y stock:** alta/edición con foto, precios, stock, tallas y colores, y aviso de stock mínimo; ajuste rápido ±; filtros por stock bajo, agotados u ocultos; valor del inventario.
- **Diseño:** 12 plantillas de colores por rubro (ropa, calzado, abarrotes, ferretería, belleza, juguetes, tecnología…), colores a mano con revisión de legibilidad y vista previa en vivo.
- **Perfil:** logo, datos del negocio, RUC, horario, pagos y agencias, vista previa del catálogo, nombre privado del dueño, cambio de contraseña.
- Cuenta segura: contraseñas de 8+ caracteres con letras y números (validado también en Supabase), medidor de seguridad, límite de intentos, anti‑robots, contraseña actual para cambiarla, cerrar sesión en todos los equipos. Ver [docs/SEGURIDAD.md](docs/SEGURIDAD.md).
- Freno a pedidos falsos (validación en el servidor y límites por celular, conexión y tienda), términos de uso y privacidad, cron para que Supabase no se pause y copia semanal de la base de datos.

## Tecnologías

| Parte | Herramienta |
|---|---|
| Frontend y servidor | [Next.js 15](https://nextjs.org) (App Router, React 19, TypeScript) |
| Estilos | [Tailwind CSS v4](https://tailwindcss.com) |
| Base de datos, login y fotos | [Supabase](https://supabase.com) (PostgreSQL + Row Level Security, Auth, Storage) |
| Hosting | [Vercel](https://vercel.com) |
| Excel | [write-excel-file](https://www.npmjs.com/package/write-excel-file) (archivos `.xlsx` en el navegador) |

Todo funciona en los **planes gratuitos** de Supabase y Vercel.

## Empezar en tu computadora

Requisitos: Node.js 20 o superior y un proyecto de Supabase.

```bash
git clone <url-de-este-repositorio>
cd pedidomayor-app
npm install
cp .env.example .env.local      # y completa la URL y la clave pública de Supabase
npm run dev                     # abre http://localhost:3000
```

Antes del primer uso, prepara la base de datos ejecutando los scripts de `supabase/` en orden (ver [docs/BASE_DE_DATOS.md](docs/BASE_DE_DATOS.md)).

### Comandos

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | Compila para producción |
| `npm start` | Ejecuta la versión compilada |
| `npm run lint` | Revisa el código con ESLint |
| `npm test` | Pruebas automáticas (Vitest) |
| `npm run revisar` | Lint + tipos + pruebas, como en GitHub |
| `npx tsc --noEmit` | Revisa los tipos de TypeScript |

## Documentación

| Documento | Contenido |
|---|---|
| [docs/GUIA_DE_USO.md](docs/GUIA_DE_USO.md) | Manual para el dueño del negocio (paso a paso) |
| [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md) | Estructura del código, rutas y flujo de un pedido |
| [docs/BASE_DE_DATOS.md](docs/BASE_DE_DATOS.md) | Tablas, seguridad (RLS), funciones y scripts SQL |
| [docs/SEGURIDAD.md](docs/SEGURIDAD.md) | Protecciones de cuentas, datos y cabeceras |
| [docs/DESPLIEGUE.md](docs/DESPLIEGUE.md) | Cómo configurar Supabase y publicar en Vercel |
| [docs/HISTORIAL.md](docs/HISTORIAL.md) | Fases del proyecto y pendientes |

## Estructura rápida

```
src/
  app/                 páginas (landing, catálogo, login, panel)
  components/          piezas reutilizables (Catálogo, Logo, imagen de producto…)
  lib/                 lógica: pedidos, base de datos, formatos, Supabase
  middleware.ts        mantiene la sesión activa
supabase/              scripts SQL de la base de datos
docs/                  documentación
```

## Licencia

Proyecto privado en desarrollo. Todos los derechos reservados.
