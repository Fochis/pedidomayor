-- PedidoMayor · Fase 30: verificación en dos pasos (MFA con app de códigos, TOTP) y borrado de fotos
-- Se puede correr más de una vez.
--
-- Idea: quien activó la verificación en dos pasos y solo puso su contraseña (sesión "aal1")
-- es tratado por la base como si NO hubiera entrado, hasta que escriba el código (sesión "aal2").
-- El administrador además está OBLIGADO a tenerla: sin código no es administrador.

-- 1) Usuario "verificado": auth.uid() solo si no tiene dos pasos o ya puso el código
create or replace function public.pm_uid()
returns uuid language sql stable security definer set search_path = '' as $$
  select case
    when auth.uid() is null then null
    when coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2' then auth.uid()
    when exists (select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.status = 'verified') then null
    else auth.uid()
  end
$$;
revoke all on function public.pm_uid() from public;
grant execute on function public.pm_uid() to anon, authenticated;

-- ¿La sesión puede usar el panel? (para que la app mande a escribir el código)
create or replace function public.pm_aal_ok()
returns boolean language sql stable security definer set search_path = '' as $$
  select auth.uid() is null or public.pm_uid() is not null
$$;
revoke all on function public.pm_aal_ok() from public, anon;
grant execute on function public.pm_aal_ok() to authenticated;

-- 2) Las funciones que actúan "como el usuario" usan pm_uid() en vez de auth.uid().
--    (Se dejan con auth.uid() las que solo cuentan límites o anotan quién hizo algo.)
do $$
declare f record; d text;
begin
  for f in
    select p.oid, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prokind = 'f' and p.prosecdef
      and p.proname = any (array[
        'aceptar_invitacion', 'admin_agregar_cobro', 'archivos_de_mi_cuenta', 'cancelar_invitacion', 'crear_invitacion',
        'eliminar_mi_cuenta', 'guardar_sucursales', 'mi_equipo', 'mi_invitacion', 'mi_tienda', 'pedir_plan_pro',
        'pm_es_equipo', 'pm_mismo_equipo', 'pm_puede_subir_foto', 'pm_soy_dueno', 'quitar_miembro', 'salir_de_tienda'])
  loop
    d := pg_get_functiondef(f.oid);
    if position('auth.uid()' in d) > 0 then
      execute replace(d, 'auth.uid()', 'public.pm_uid()');
    end if;
  end loop;
end $$;

-- 3) Administrador: debe estar en admins Y haber entrado con su código
create or replace function public.pm_es_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is not null
     and coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
     and exists (select 1 from public.admins where usuario = auth.uid())
$$;

-- Para la app: no | sin_mfa (falta activarla) | verificar (falta el código) | ok. Solo dice el estado propio.
create or replace function public.pm_estado_admin()
returns text language sql stable security definer set search_path = '' as $$
  select case
    when auth.uid() is null or not exists (select 1 from public.admins where usuario = auth.uid()) then 'no'
    when not exists (select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.status = 'verified') then 'sin_mfa'
    when coalesce(auth.jwt() ->> 'aal', 'aal1') <> 'aal2' then 'verificar'
    else 'ok'
  end
$$;
revoke all on function public.pm_estado_admin() from public, anon;
grant execute on function public.pm_estado_admin() to authenticated;

-- 4) Reglas que usaban auth.uid() directo
alter policy "tiendas: editar la mia" on public.tiendas using (dueno = public.pm_uid()) with check (dueno = public.pm_uid());
alter policy "tiendas: crear la mia" on public.tiendas with check (dueno = public.pm_uid() and public.pm_tienda_de(public.pm_uid()) is null);
alter policy "perfiles: solo el dueño" on public.perfiles using (usuario = public.pm_uid()) with check (usuario = public.pm_uid());
alter policy "miembros: ver" on public.miembros using (usuario = public.pm_uid() or public.pm_soy_dueno(tienda_id));

-- 5) Fotos: Supabase solo deja borrar un archivo si también se puede "ver" por la API.
--    Faltaba esta regla y por eso las fotos reemplazadas o borradas se quedaban guardadas.
drop policy if exists "fotos: ver las de mi equipo" on storage.objects;
create policy "fotos: ver las de mi equipo" on storage.objects for select to authenticated
  using (bucket_id = 'fotos' and public.pm_mismo_equipo((storage.foldername(name))[1]));
