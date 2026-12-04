# Configuración y despliegue

Todo funciona con los **planes gratuitos** de Supabase y Vercel (no se necesita tarjeta).

## 1. Supabase
1. Crea un proyecto en https://supabase.com (región recomendada: São Paulo, la más cercana a Perú).
2. **SQL Editor:** ejecuta en orden `supabase/esquema.sql`, `supabase/fase4.sql` y `supabase/fase4b.sql`.
3. **Authentication → URL Configuration:**
   - *Site URL:* la URL de producción (ej. `https://pedidomayor.vercel.app`).
   - *Redirect URLs:* `https://<tu-dominio>/**` y `http://localhost:3000/**`.
4. **Authentication → Sign In / Providers → Email:**
   - En desarrollo, *Confirm email* está **desactivado** para registrarse sin correo de confirmación.
   - Antes del lanzamiento real: activarlo y configurar un SMTP propio (Brevo o Resend tienen planes gratuitos), porque el correo incluido de Supabase tiene un límite muy bajo.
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
2. Si conectas el repositorio de GitHub a Vercel, cada `git push` a la rama principal publica automáticamente.

## 4. Verificación después de publicar
- `/` y `/<slug>` responden 200.
- `/panel` sin sesión redirige a `/entrar`.
- Crear un pedido de prueba desde el catálogo y verlo en **Pedidos**; luego borrarlo.

## Problemas conocidos
- **`fetch failed` / `UNABLE_TO_VERIFY_LEAF_SIGNATURE` en local:** algunos entornos interceptan HTTPS. Ejecuta `npm run dev` desde una terminal normal.
- **Errores de tipos en `.next/types` después de borrar una página:** borra la carpeta `.next/types` y vuelve a compilar.
