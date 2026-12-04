# Configuración y despliegue

Todo funciona con los **planes gratuitos** de Supabase y Vercel (no se necesita tarjeta).

## 1. Supabase
1. Crea un proyecto en https://supabase.com (región recomendada: São Paulo, la más cercana a Perú).
2. **SQL Editor:** ejecuta en orden `supabase/esquema.sql`, `supabase/fase4.sql`, `supabase/fase4b.sql` y `supabase/fase5.sql`.
3. **Authentication → URL Configuration:**
   - *Site URL:* la URL de producción (ej. `https://pedidomayor.vercel.app`).
   - *Redirect URLs:* `https://<tu-dominio>/**` y `http://localhost:3000/**`.
4. **Authentication → Sign In / Providers → Email:**
   - En desarrollo, *Confirm email* está **desactivado** para registrarse sin correo de confirmación.
   - Antes del lanzamiento real: activarlo y configurar un SMTP propio (Brevo o Resend tienen planes gratuitos), porque el correo incluido de Supabase tiene un límite muy bajo.
   - *Minimum password length:* **8** y *Password requirements:* **Letters and digits**.
5. **Project Settings → API:** copia la *Project URL* y la clave pública (*anon* / *publishable*).

> ⚠️ Nunca pongas en el frontend ni en Git la clave `service_role` ni la contraseña de la base de datos.

## 2. Variables de entorno

| Variable | Valor |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL de Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Clave pública (anon / publishable) |

En local van en `.env.local` (copia de `.env.example`, ignorado por Git).

## 3. Vercel
1. Importa el repositorio en https://vercel.com (plan Hobby) o usa la CLI:
   ```bash
   npx vercel login
   npx vercel link
   npx vercel env add NEXT_PUBLIC_SUPABASE_URL         # production, preview y development
   npx vercel env add NEXT_PUBLIC_SUPABASE_ANON_KEY
   npx vercel deploy --prod
   ```
2. Si conectas el repositorio de GitHub a Vercel, cada `git push` a la rama principal publica automáticamente (ver §9).

## 4. Verificación después de publicar
- `/` y `/<slug>` responden 200.
- `/panel` sin sesión redirige a `/entrar`.
- Crear un pedido de prueba desde el catálogo y verlo en **Pedidos**; luego borrarlo.
- `/api/salud` responde `{"ok":true}`; `/terminos` y `/privacidad` responden 200.

## 5. Que Supabase no se pause (gratis)
El plan Free de Supabase pausa el proyecto si pasa ~7 días sin uso. Para evitarlo:
- `vercel.json` programa un **cron diario** (13:00 UTC = 8:00 a. m. en Perú) que visita `/api/salud`.
- `/api/salud` hace una consulta mínima a la base de datos y responde `{"ok": true}`.
- Ver que funciona: Vercel → proyecto → **Settings → Cron Jobs**.

### Tarea de la base (pg_cron)
Desde la fase 32, la base de datos tiene su propio reloj (extensión `pg_cron`, incluida gratis): la tarea `pedidomayor-cancelar-sin-pago` corre cada hora y cancela los pedidos sin pagar según los días de cada tienda. Se ve en Supabase → **Integrations → Cron**. Si el proyecto se pausara, la tarea se detiene y sigue sola al reactivarlo.

## 6. Copias de seguridad semanales (gratis)
El plan Free de Supabase no guarda copias descargables. El archivo `.github/workflows/respaldo.yml` hace una copia de la base de datos **cada lunes** con GitHub Actions y la guarda 30 días como *artifact* del repositorio (privado).

Para activarlo (una sola vez, lo hace la dueña de la cuenta):
1. Supabase → **Connect** → *Session pooler* → copiar la cadena `postgresql://postgres.xxxx:[YOUR-PASSWORD]@...:5432/postgres` y poner la contraseña de la base de datos.
2. GitHub → repositorio → **Settings → Secrets and variables → Actions → New repository secret**. Nombre: `SUPABASE_DB_URL`, valor: la cadena del paso 1.
3. GitHub → **Actions → Respaldo de la base de datos → Run workflow** para probarlo.

Sin el secreto, el respaldo se salta solo (no falla). Para restaurar: `pg_restore --no-owner -d "<cadena>" respaldo.dump`.

## 7. Confirmar el correo al registrarse (SMTP gratuito)

> **Estado:** activado el 3/12/2026 (Brevo, clave SMTP `supabase` sin vencimiento; caduca si pasa 90 días sin enviar correos — en ese caso generar otra y pegarla en Supabase).

El correo de Supabase por defecto **solo llega a miembros del equipo** y tiene un límite muy bajo, por eso *Confirm email* está apagado. Para encenderlo:
1. Crear una cuenta gratis en **Brevo** (300 correos al día) y verificar un remitente (ej. el correo de contacto de PedidoMayor).
2. Brevo → **SMTP & API → SMTP** → generar una *SMTP key*.
3. Supabase → **Authentication → Emails → SMTP Settings → Enable custom SMTP**:
   - Sender email: el remitente verificado · Sender name: `PedidoMayor`
   - Host: `smtp-relay.brevo.com` · Port: `587`
   - Username: el *login* SMTP que muestra Brevo · Password: la *SMTP key*
4. Supabase → **Authentication → Emails → Templates**: pegar las plantillas en español de `supabase/correos/` (*Confirm sign up*, *Reset password*, *Change email address*). Asuntos sugeridos: “Confirma tu cuenta de PedidoMayor”, “Cambia tu contraseña de PedidoMayor”, “Confirma tu nuevo correo”.
5. Supabase → **Authentication → Sign In / Providers → Email → Confirm email: ON**.
6. Probar registrándose con un correo nuevo: debe llegar el correo y el enlace debe abrir `/auth/confirmar`.

> No encender *Confirm email* antes del paso 3: los dueños nuevos no recibirían el correo y no podrían entrar.

## Problemas conocidos
- **Vercel: “The commit author doesn't have access to this team”:** en el plan Hobby, Vercel solo acepta publicar commits cuyo autor (el correo de `git config user.email`) sea el dueño de la cuenta de Vercel. Solución: agregar y verificar ese correo en Vercel → Account Settings → Emails, o usar en Git el mismo correo de la cuenta de Vercel.
- **`fetch failed` / `UNABLE_TO_VERIFY_LEAF_SIGNATURE` en local:** algunos entornos interceptan HTTPS. Ejecuta `npm run dev` desde una terminal normal.
- **Errores de tipos en `.next/types` después de borrar una página:** borra la carpeta `.next/types` y vuelve a compilar.

## 8. Aviso de pedido nuevo por correo (Brevo API)
**Estado: activado (4/12/2026).**
1. Correr `supabase/fase8.sql`.
2. En Brevo → **SMTP y API → Claves API → Generar**: nombre `pedidomayor-avisos`, *Sin vencimiento*, acceso **Restringido** con solo **Emails transaccionales: Todos**. (Caduca si pasan 90 días sin pedidos.)
3. En Supabase → **Integrations → Vault → Add new secret**: nombre `brevo_api_key`, valor = la clave.
4. Si la clave se cambia o caduca, se edita el secreto en Vault; no hay que tocar el código.

## 9. Publicar solo con cada cambio en GitHub (gratis)
**Estado: pendiente. Lo conecta la dueña de la cuenta, porque hay que dar permiso a Vercel en GitHub.**
1. Entra a https://vercel.com con tu cuenta → proyecto **pedidomayor** → **Settings → Git**.
2. Toca **Connect Git Repository** → **GitHub**. Si GitHub pide instalar **Vercel**, elige **Only select repositories** → `Fochis/pedidomayor` → **Install**.
3. Deja **Production Branch** en `main`. Las variables de Supabase ya están guardadas en Vercel; no hay que repetirlas.
4. Desde ahí, cada `git push` a `main` publica solo, y cada rama o pull request tiene su propia vista previa.
- En el plan Hobby con repositorio privado, Vercel solo publica commits cuyo autor es la dueña de la cuenta: este repositorio ya usa ese correo como identidad de Git.
- Si algo falla, `npx vercel deploy --prod` sigue funcionando como antes.

## 10. Pruebas automáticas
- `npm test`: pruebas de la app (Vitest, carpeta `pruebas/`): precios por mayor y escalas, carrito, mensaje de WhatsApp, datos del cliente, contraseñas, planes, clientes, colores, enlaces y errores.
- `npm run revisar`: lint + tipos + pruebas (lo mismo que revisa GitHub).
- `supabase/pruebas.sql`: permisos de la base de datos (visitante, dueño, ayudante, otra persona). Se corre en el SQL Editor y **no guarda nada**; debe decir `PRUEBAS OK (N)`.
- GitHub corre todo en cada push (`.github/workflows/pruebas.yml`); la prueba de la base de datos usa el mismo secreto `SUPABASE_DB_URL` del respaldo.

## 11. Registro de errores (sin servicios externos)
- `supabase/fase18.sql` crea la tabla privada `errores`. La app guarda ahí los errores del navegador (`VigilarErrores`, `error.tsx`, `global-error.tsx`) y del servidor (`src/instrumentation.ts`).
- El administrador los ve en **/admin/errores** (y el número de las últimas 24 h en /admin).
- Elegimos esto en lugar de Sentry para no abrir otra cuenta ni enviar datos a terceros.
