-- PedidoMayor · Fase 14: panel de administrador
-- Se puede correr más de una vez.
-- Después de correrlo, agrega tu usuario como administrador (una sola vez, cambia el correo):
--   insert into public.admins (usuario) select id from auth.users where email = 'TU_CORREO' on conflict do nothing;

-- ============ ADMINISTRADORES ============
-- Nadie puede leer ni cambiar esta tabla desde la app: solo se usa dentro de las funciones.
create table if not exists public.admins (
  usuario uuid primary key references auth.users (id) on delete cascade,
  creado  timestamptz not null default now()
);
alter table public.admins enable row level security;
revoke all on public.admins from anon, authenticated;

create or replace function public.pm_es_admin()
returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and exists (select 1 from public.admins where usuario = auth.uid())
$$;
revoke all on function public.pm_es_admin() from public, anon;
grant execute on function public.pm_es_admin() to authenticated;

-- ============ PAUSAR UNA TIENDA ============
alter table public.tiendas add column if not exists pausada boolean not null default false;
alter table public.tiendas add column if not exists pausada_motivo text check (pausada_motivo is null or char_length(pausada_motivo) <= 200);
alter table public.tiendas add column if not exists pausada_en timestamptz;

-- El dueño no puede pausar ni despausar su tienda: solo el administrador (con admin_pausar_tienda).
create or replace function public.tiendas_proteger_pausa()
returns trigger
language plpgsql set search_path = public as $$
begin
  if current_user in ('anon', 'authenticated') then
    if tg_op = 'INSERT' then
      new.pausada := false; new.pausada_motivo := null; new.pausada_en := null;
    elsif (new.pausada, new.pausada_motivo, new.pausada_en) is distinct from (old.pausada, old.pausada_motivo, old.pausada_en) then
      raise exception 'solo el administrador puede pausar una tienda';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists tiendas_pausa on public.tiendas;
create trigger tiendas_pausa before insert or update on public.tiendas
  for each row execute function public.tiendas_proteger_pausa();

-- Una tienda pausada no recibe pedidos nuevos (aunque alguien llame directo a registrar_pedido).
create or replace function public.pedidos_tienda_activa()
returns trigger
language plpgsql set search_path = public as $$
begin
  if exists (select 1 from public.tiendas where id = new.tienda_id and pausada) then
    raise exception 'tienda pausada';
  end if;
  return new;
end $$;
drop trigger if exists pedidos_tienda_activa on public.pedidos;
create trigger pedidos_tienda_activa before insert on public.pedidos
  for each row execute function public.pedidos_tienda_activa();

create or replace function public.admin_pausar_tienda(p_tienda uuid, p_pausar boolean, p_motivo text default null)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.pm_es_admin() then raise exception 'sin permiso'; end if;
  update public.tiendas set
    pausada = p_pausar,
    pausada_motivo = case when p_pausar then nullif(left(trim(coalesce(p_motivo, '')), 200), '') end,
    pausada_en = case when p_pausar then now() end
  where id = p_tienda;
  if not found then raise exception 'tienda no existe'; end if;
end $$;
revoke all on function public.admin_pausar_tienda(uuid, boolean, text) from public, anon;
grant execute on function public.admin_pausar_tienda(uuid, boolean, text) to authenticated;

-- ============ RESUMEN PARA EL ADMINISTRADOR ============
-- Solo números por tienda: no muestra datos de los clientes de cada tienda.
create or replace function public.admin_tiendas()
returns table (
  id uuid, slug text, nombre text, creado timestamptz, correo text, correo_confirmado boolean, ultimo_ingreso timestamptz,
  productos int, productos_activos int, pedidos int, pedidos_30d int, ventas numeric, ventas_30d numeric,
  ultimo_pedido timestamptz, pausada boolean, pausada_motivo text, pausada_en timestamptz
)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.pm_es_admin() then raise exception 'sin permiso'; end if;
  return query
  select t.id, t.slug, t.nombre, t.creado, u.email::text, u.email_confirmed_at is not null, u.last_sign_in_at,
    (select count(*)::int from public.productos p where p.tienda_id = t.id),
    (select count(*)::int from public.productos p where p.tienda_id = t.id and p.activo),
    coalesce(pe.pedidos, 0), coalesce(pe.pedidos_30d, 0), coalesce(pe.ventas, 0), coalesce(pe.ventas_30d, 0),
    pe.ultimo, t.pausada, t.pausada_motivo, t.pausada_en
  from public.tiendas t
  left join auth.users u on u.id = t.dueno
  left join lateral (
    select count(*)::int as pedidos,
      count(*) filter (where x.creado > now() - interval '30 days')::int as pedidos_30d,
      coalesce(sum(x.total) filter (where x.estado in ('pagado', 'enviado', 'entregado')), 0) as ventas,
      coalesce(sum(x.total) filter (where x.estado in ('pagado', 'enviado', 'entregado') and x.creado > now() - interval '30 days'), 0) as ventas_30d,
      max(x.creado) as ultimo
    from public.pedidos x where x.tienda_id = t.id
  ) pe on true
  order by t.creado desc;
end $$;
revoke all on function public.admin_tiendas() from public, anon;
grant execute on function public.admin_tiendas() to authenticated;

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
    'pedidos_hoy', (select count(*) from public.pedidos where creado >= (date_trunc('day', now() at time zone 'America/Lima') at time zone 'America/Lima')),
    'pedidos_30d', (select count(*) from public.pedidos where creado > now() - interval '30 days'),
    'ventas_30d', (select coalesce(sum(total), 0) from public.pedidos where estado in ('pagado', 'enviado', 'entregado') and creado > now() - interval '30 days')
  );
end $$;
revoke all on function public.admin_totales() from public, anon;
grant execute on function public.admin_totales() to authenticated;

select 'ok' as fase14,
  (select count(*) from public.admins) as admins,
  (select count(*) from public.tiendas where pausada) as pausadas;
