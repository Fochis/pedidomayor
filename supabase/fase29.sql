-- PedidoMayor · Fase 29: arreglos de la prueba de seguridad (4 de diciembre de 2026)
-- Se puede correr más de una vez.

-- 1) El plan de una tienda ya no se puede preguntar desde afuera.
--    pm_plan_de queda solo para uso interno (las funciones del administrador y de invitaciones la siguen usando,
--    porque corren como dueño de la base). El control de productos usa pm_mi_plan, que solo responde al equipo.
create or replace function public.pm_mi_plan(p_tienda uuid)
returns text language sql stable security definer set search_path = public as $$
  select case when public.pm_es_equipo(p_tienda) then public.pm_plan_de(p_tienda) else 'gratis' end
$$;
revoke all on function public.pm_mi_plan(uuid) from public, anon;
grant execute on function public.pm_mi_plan(uuid) to authenticated;

create or replace function public.productos_limites_plan()
returns trigger language plpgsql set search_path = public as $$
declare v_plan text;
begin
  if current_user not in ('anon', 'authenticated') then return new; end if;
  v_plan := coalesce(public.pm_mi_plan(new.tienda_id), 'gratis');
  if tg_op = 'INSERT' then
    perform pg_advisory_xact_lock(hashtext('productos:' || new.tienda_id::text));
    if (select count(*) from public.productos where tienda_id = new.tienda_id) >= public.pm_limite_productos(v_plan) then
      raise exception 'límite de productos de tu plan (%)', public.pm_limite_productos(v_plan);
    end if;
  end if;
  if v_plan = 'gratis' and jsonb_array_length(coalesce(new.escalas, '[]'::jsonb)) > 0
     and (tg_op = 'INSERT' or new.escalas is distinct from old.escalas) then
    raise exception 'más precios por mayor es del plan Pro';
  end if;
  return new;
end $$;

revoke all on function public.pm_plan_de(uuid) from public, anon, authenticated;

-- 2) Función interna de Supabase que no necesita nadie desde la app
do $$ begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    revoke all on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end $$;

-- 3) Nadie borra tiendas desde la app (no hay regla para eso; se quita también el permiso)
revoke delete on public.tiendas from anon, authenticated;

-- 4) Fotos: solo sube quien tiene tienda o es ayudante, con nombre de imagen válido y un tope por cuenta
create or replace function public.pm_puede_subir_foto(p_nombre text)
returns boolean language plpgsql stable security definer set search_path = public as $$
declare v_tienda uuid; v_tope int;
begin
  if auth.uid() is null
     or p_nombre !~ '^[0-9a-f-]{36}/[A-Za-z0-9_-]{1,80}\.(jpg|jpeg|png|webp)$'
     or split_part(p_nombre, '/', 1) <> auth.uid()::text then
    return false;
  end if;
  v_tienda := public.pm_tienda_de(auth.uid());
  if v_tienda is null then return false; end if;
  v_tope := public.pm_limite_productos(public.pm_plan_de(v_tienda)) * 2 + 20;
  return (select count(*) from storage.objects
          where bucket_id = 'fotos' and name like auth.uid()::text || '/%') < v_tope;
end $$;
revoke all on function public.pm_puede_subir_foto(text) from public, anon;
grant execute on function public.pm_puede_subir_foto(text) to authenticated;

drop policy if exists "fotos: subir las mias" on storage.objects;
create policy "fotos: subir las mias" on storage.objects for insert to authenticated
  with check (bucket_id = 'fotos' and public.pm_puede_subir_foto(name));

-- 5) Links de tienda que chocan con páginas de la app
alter table public.tiendas drop constraint if exists tiendas_slug_libre;
alter table public.tiendas add constraint tiendas_slug_libre check (slug <> all (array[
  'panel', 'entrar', 'salir', 'auth', 'api', 'admin', 'recuperar', 'nueva-clave', 'terminos', 'privacidad',
  'textiles-ejemplo', 'sin-conexion', 'iconos', 'planes', 'unirse', 'fotos'
]));
