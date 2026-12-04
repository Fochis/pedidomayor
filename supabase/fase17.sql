-- PedidoMayor · Fase 17: varias personas por tienda (ayudantes)
-- Se puede correr más de una vez. Necesita las fases 14 y 15.
-- El dueño invita por correo; el ayudante entra con su propia cuenta y puede atender
-- pedidos y productos. Perfil, diseño, plan y equipo siguen siendo solo del dueño.
-- Plan Gratis: 1 ayudante · Plan Pro: 5 ayudantes.

-- ============ TABLAS ============
create table if not exists public.miembros (
  tienda_id uuid not null references public.tiendas (id) on delete cascade,
  usuario   uuid not null references auth.users (id) on delete cascade,
  correo    text not null,
  creado    timestamptz not null default now(),
  primary key (tienda_id, usuario),
  unique (usuario)                        -- una persona ayuda en una sola tienda
);

create table if not exists public.invitaciones (
  id        uuid primary key default gen_random_uuid(),
  tienda_id uuid not null references public.tiendas (id) on delete cascade,
  correo    text not null check (char_length(correo) <= 120 and correo ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  codigo    text not null unique default (replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '')),
  creado    timestamptz not null default now(),
  expira    timestamptz not null default now() + interval '7 days',
  unique (tienda_id, correo)
);

alter table public.miembros enable row level security;
alter table public.invitaciones enable row level security;
revoke all on public.miembros, public.invitaciones from anon, authenticated;
grant select on public.miembros, public.invitaciones to authenticated;   -- cambios solo con las funciones de abajo

-- ============ ¿QUIÉN ES DE QUÉ TIENDA? ============
-- Tienda de un usuario: la suya (dueño) o donde ayuda
create or replace function public.pm_tienda_de(p_usuario uuid)
returns uuid
language sql stable security definer set search_path = public as $$
  select coalesce(
    (select id from public.tiendas where dueno = p_usuario),
    (select tienda_id from public.miembros where usuario = p_usuario))
$$;
revoke all on function public.pm_tienda_de(uuid) from public, anon;
grant execute on function public.pm_tienda_de(uuid) to authenticated;   -- lo usa la regla de crear tienda

-- ¿El usuario con sesión es del equipo de esta tienda (dueño o ayudante)?
create or replace function public.pm_es_equipo(p_tienda uuid)
returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and (
    exists (select 1 from public.tiendas where id = p_tienda and dueno = auth.uid())
    or exists (select 1 from public.miembros where tienda_id = p_tienda and usuario = auth.uid()))
$$;
revoke all on function public.pm_es_equipo(uuid) from public;
grant execute on function public.pm_es_equipo(uuid) to anon, authenticated;   -- lo usan las reglas públicas de productos (para visitantes da falso)

-- ¿La carpeta de fotos de ese usuario es de alguien de mi mismo equipo?
create or replace function public.pm_mismo_equipo(p_carpeta text)
returns boolean
language plpgsql stable security definer set search_path = public as $$
declare mia uuid;
begin
  if auth.uid() is null or p_carpeta !~ '^[0-9a-f-]{36}$' then return false; end if;
  if p_carpeta = auth.uid()::text then return true; end if;
  mia := public.pm_tienda_de(auth.uid());
  return mia is not null and mia = public.pm_tienda_de(p_carpeta::uuid);
end $$;
revoke all on function public.pm_mismo_equipo(text) from public, anon;
grant execute on function public.pm_mismo_equipo(text) to authenticated;

create or replace function public.pm_limite_miembros(p_plan text)
returns int
language sql immutable as $$
  select case when p_plan = 'pro' then 5 else 1 end
$$;

-- ============ PERMISOS (RLS) CON EQUIPO ============
drop policy if exists "miembros: ver" on public.miembros;
create policy "miembros: ver" on public.miembros for select to authenticated
  using (usuario = auth.uid() or exists (select 1 from public.tiendas t where t.id = tienda_id and t.dueno = auth.uid()));

drop policy if exists "invitaciones: ver las de mi tienda" on public.invitaciones;
create policy "invitaciones: ver las de mi tienda" on public.invitaciones for select to authenticated
  using (exists (select 1 from public.tiendas t where t.id = tienda_id and t.dueno = auth.uid()));

-- Quien ya ayuda en una tienda no puede crear otra
drop policy if exists "tiendas: crear la mia" on public.tiendas;
create policy "tiendas: crear la mia" on public.tiendas for insert to authenticated
  with check (dueno = auth.uid() and public.pm_tienda_de(auth.uid()) is null);

drop policy if exists "productos: ver" on public.productos;
create policy "productos: ver" on public.productos for select using (activo or public.pm_es_equipo(tienda_id));

drop policy if exists "productos: manejar los mios" on public.productos;
create policy "productos: manejar los mios" on public.productos for all to authenticated
  using (public.pm_es_equipo(tienda_id)) with check (public.pm_es_equipo(tienda_id));

drop policy if exists "variantes: ver" on public.variantes;
create policy "variantes: ver" on public.variantes for select using (
  exists (select 1 from public.productos p where p.id = producto_id and (p.activo or public.pm_es_equipo(p.tienda_id))));

drop policy if exists "variantes: manejar las mias" on public.variantes;
create policy "variantes: manejar las mias" on public.variantes for all to authenticated
  using (exists (select 1 from public.productos p where p.id = producto_id and public.pm_es_equipo(p.tienda_id)))
  with check (exists (select 1 from public.productos p where p.id = producto_id and public.pm_es_equipo(p.tienda_id)));

drop policy if exists "pedidos: ver los mios" on public.pedidos;
create policy "pedidos: ver los mios" on public.pedidos for select to authenticated using (public.pm_es_equipo(tienda_id));

drop policy if exists "pedidos: cambiar estado de los mios" on public.pedidos;
create policy "pedidos: cambiar estado de los mios" on public.pedidos for update to authenticated
  using (public.pm_es_equipo(tienda_id)) with check (public.pm_es_equipo(tienda_id));

drop policy if exists "comprobantes: ver los de mi tienda" on storage.objects;
create policy "comprobantes: ver los de mi tienda" on storage.objects for select to authenticated
  using (bucket_id = 'comprobantes' and exists (
    select 1 from public.pedidos p where p.id::text = split_part(name, '/', 1) and public.pm_es_equipo(p.tienda_id)));

-- Fotos: cada uno sube a su carpeta; se pueden borrar las del mismo equipo (al cambiar la foto de un producto)
drop policy if exists "fotos: borrar las mias" on storage.objects;
create policy "fotos: borrar las mias" on storage.objects for delete to authenticated
  using (bucket_id = 'fotos' and public.pm_mismo_equipo((storage.foldername(name))[1]));

-- ============ INVITACIONES ============
create or replace function public.crear_invitacion(p_correo text)
returns text
language plpgsql security definer set search_path = public as $$
declare t public.tiendas; v_correo text := lower(trim(coalesce(p_correo, ''))); v_codigo text; v_limite int;
begin
  select * into t from public.tiendas where dueno = auth.uid();
  if not found then raise exception 'solo el dueño puede invitar'; end if;
  if v_correo !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or char_length(v_correo) > 120 then raise exception 'correo inválido'; end if;
  if v_correo = lower((select email from auth.users where id = auth.uid())) then raise exception 'ese es tu propio correo'; end if;
  if exists (select 1 from public.miembros where tienda_id = t.id and lower(correo) = v_correo) then raise exception 'ya es parte de tu equipo'; end if;
  delete from public.invitaciones where tienda_id = t.id and (correo = v_correo or expira < now());
  v_limite := public.pm_limite_miembros(public.pm_plan_de(t.id));
  if (select count(*) from public.miembros where tienda_id = t.id)
     + (select count(*) from public.invitaciones where tienda_id = t.id) >= v_limite then
    raise exception 'límite de ayudantes de tu plan (%)', v_limite;
  end if;
  insert into public.invitaciones (tienda_id, correo) values (t.id, v_correo) returning codigo into v_codigo;
  return v_codigo;
end $$;
revoke all on function public.crear_invitacion(text) from public, anon;
grant execute on function public.crear_invitacion(text) to authenticated;

create or replace function public.cancelar_invitacion(p_id uuid)
returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from public.invitaciones i using public.tiendas t
  where i.id = p_id and t.id = i.tienda_id and t.dueno = auth.uid();
end $$;
revoke all on function public.cancelar_invitacion(uuid) from public, anon;
grant execute on function public.cancelar_invitacion(uuid) to authenticated;

create or replace function public.quitar_miembro(p_usuario uuid)
returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from public.miembros m using public.tiendas t
  where m.usuario = p_usuario and t.id = m.tienda_id and t.dueno = auth.uid();
  if not found then raise exception 'no es parte de tu equipo'; end if;
end $$;
revoke all on function public.quitar_miembro(uuid) from public, anon;
grant execute on function public.quitar_miembro(uuid) to authenticated;

-- El ayudante deja la tienda
create or replace function public.salir_de_tienda()
returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from public.miembros where usuario = auth.uid();
end $$;
revoke all on function public.salir_de_tienda() from public, anon;
grant execute on function public.salir_de_tienda() to authenticated;

-- Datos de una invitación para la página /unirse/<código> (quien tiene el enlace)
create or replace function public.ver_invitacion(p_codigo text)
returns table (tienda text, correo text, vigente boolean)
language sql stable security definer set search_path = public as $$
  select t.nombre, i.correo, i.expira > now() and not t.pausada
  from public.invitaciones i join public.tiendas t on t.id = i.tienda_id
  where i.codigo = p_codigo and char_length(p_codigo) = 64
$$;
revoke all on function public.ver_invitacion(text) from public;
grant execute on function public.ver_invitacion(text) to anon, authenticated;

create or replace function public.aceptar_invitacion(p_codigo text)
returns void
language plpgsql security definer set search_path = public as $$
declare i public.invitaciones; v_correo text; v_limite int;
begin
  if auth.uid() is null then raise exception 'sin sesión'; end if;
  select * into i from public.invitaciones where codigo = p_codigo and char_length(p_codigo) = 64 for update;
  if not found or i.expira < now() then raise exception 'invitación vencida'; end if;
  select lower(email) into v_correo from auth.users where id = auth.uid();
  if v_correo is distinct from i.correo then raise exception 'otro correo'; end if;
  if public.pm_tienda_de(auth.uid()) is not null then raise exception 'ya tienes tienda'; end if;
  v_limite := public.pm_limite_miembros(public.pm_plan_de(i.tienda_id));
  if (select count(*) from public.miembros where tienda_id = i.tienda_id) >= v_limite then
    raise exception 'límite de ayudantes de tu plan (%)', v_limite;
  end if;
  insert into public.miembros (tienda_id, usuario, correo) values (i.tienda_id, auth.uid(), v_correo);
  delete from public.invitaciones where id = i.id;
end $$;
revoke all on function public.aceptar_invitacion(text) from public, anon;
grant execute on function public.aceptar_invitacion(text) to authenticated;

select 'ok' as fase17,
  (select count(*) from public.miembros) as miembros,
  public.pm_limite_miembros('gratis') as limite_gratis,
  public.pm_limite_miembros('pro') as limite_pro;
