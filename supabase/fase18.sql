-- PedidoMayor · Fase 18: registro de errores (propio, sin servicios externos)
-- Se puede correr más de una vez. Necesita las fases 14 y 15.
-- La app guarda aquí los errores del navegador y del servidor; solo el administrador los ve (/admin/errores).
-- Sin datos personales: se borran correos y números largos (DNI, celular) del texto. Se guardan 30 días.

create table if not exists public.errores (
  id        bigint generated always as identity primary key,
  origen    text not null check (origen in ('navegador', 'servidor')),
  mensaje   text not null,
  ruta      text,
  detalle   text,
  navegador text,
  usuario   uuid,
  veces     int not null default 1,
  primero   timestamptz not null default now(),
  ultimo    timestamptz not null default now()
);
create index if not exists errores_ultimo on public.errores (ultimo desc);
alter table public.errores enable row level security;
revoke all on public.errores from anon, authenticated;   -- solo con las funciones de abajo

-- Quita correos y números largos (DNI, celular, tarjetas) y recorta el texto
create or replace function public.pm_limpiar_texto(p text, p_max int)
returns text
language sql immutable as $$
  select nullif(left(
    regexp_replace(
      regexp_replace(coalesce(p, ''), '[^\s@<>"'']+@[^\s@<>"'']+', '[correo]', 'g'),
      '\d{7,}', '[número]', 'g'),
    p_max), '')
$$;

-- La app reporta un error. Si el mismo error se repite en 24 h, solo suma "veces".
create or replace function public.registrar_error(p_origen text, p_mensaje text, p_ruta text default null, p_detalle text default null, p_navegador text default null)
returns void
language plpgsql security definer set search_path = public as $$
declare v_mensaje text := public.pm_limpiar_texto(p_mensaje, 500); v_ruta text := public.pm_limpiar_texto(split_part(coalesce(p_ruta, ''), '?', 1), 200);
begin
  if p_origen not in ('navegador', 'servidor') or v_mensaje is null then return; end if;
  -- Freno contra abusos: como máximo 60 registros por minuto en total
  if (select count(*) from public.errores where ultimo > now() - interval '1 minute') >= 60 then return; end if;
  update public.errores set veces = veces + 1, ultimo = now()
  where origen = p_origen and mensaje = v_mensaje and ruta is not distinct from v_ruta and ultimo > now() - interval '24 hours';
  if not found then
    insert into public.errores (origen, mensaje, ruta, detalle, navegador, usuario)
    values (p_origen, v_mensaje, v_ruta, public.pm_limpiar_texto(p_detalle, 2000), public.pm_limpiar_texto(p_navegador, 200), auth.uid());
  end if;
  delete from public.errores where ultimo < now() - interval '30 days';
end $$;
revoke all on function public.registrar_error(text, text, text, text, text) from public;
grant execute on function public.registrar_error(text, text, text, text, text) to anon, authenticated;

-- Para el administrador
create or replace function public.admin_errores()
returns table (id bigint, origen text, mensaje text, ruta text, detalle text, navegador text, tienda text, veces int, primero timestamptz, ultimo timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.pm_es_admin() then raise exception 'sin permiso'; end if;
  return query
  select e.id, e.origen, e.mensaje, e.ruta, e.detalle, e.navegador,
    (select t.nombre from public.tiendas t where t.id = public.pm_tienda_de(e.usuario)),
    e.veces, e.primero, e.ultimo
  from public.errores e order by e.ultimo desc limit 300;
end $$;
revoke all on function public.admin_errores() from public, anon;
grant execute on function public.admin_errores() to authenticated;

-- Borra un error (ya revisado) o todos (p_id null)
create or replace function public.admin_borrar_errores(p_id bigint default null)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.pm_es_admin() then raise exception 'sin permiso'; end if;
  delete from public.errores where p_id is null or id = p_id;
end $$;
revoke all on function public.admin_borrar_errores(bigint) from public, anon;
grant execute on function public.admin_borrar_errores(bigint) to authenticated;

-- Resumen del administrador: ahora con errores de las últimas 24 h
create or replace function public.admin_totales()
returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.pm_es_admin() then raise exception 'sin permiso'; end if;
  return jsonb_build_object(
    'usuarios', (select count(*) from auth.users),
    'sin_confirmar', (select count(*) from auth.users where email_confirmed_at is null),
    'sin_tienda', (select count(*) from auth.users u where not exists (select 1 from public.tiendas t where t.dueno = u.id)),
    'tiendas', (select count(*) from public.tiendas),
    'tiendas_7d', (select count(*) from public.tiendas where creado > now() - interval '7 days'),
    'pausadas', (select count(*) from public.tiendas where pausada),
    'pro', (select count(*) from public.tiendas t where public.pm_plan_de(t.id) = 'pro'),
    'piden_pro', (select count(*) from public.tiendas where plan_solicitado is not null),
    'pedidos_hoy', (select count(*) from public.pedidos where creado >= (date_trunc('day', now() at time zone 'America/Lima') at time zone 'America/Lima')),
    'pedidos_30d', (select count(*) from public.pedidos where creado > now() - interval '30 days'),
    'ventas_30d', (select coalesce(sum(total), 0) from public.pedidos where estado in ('pagado', 'enviado', 'entregado') and creado > now() - interval '30 days'),
    'errores_24h', (select coalesce(sum(veces), 0) from public.errores where ultimo > now() - interval '24 hours')
  );
end $$;
revoke all on function public.admin_totales() from public, anon;
grant execute on function public.admin_totales() to authenticated;

select 'ok' as fase18,
  public.pm_limpiar_texto('Error de ana.q@gmail.com con DNI 12345678 y celular 987654321', 500) as prueba_limpieza,
  (select count(*) from public.errores) as errores;
