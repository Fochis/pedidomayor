-- PedidoMayor · Fase 15: planes (Gratis y Pro), sin cobros dentro de la app
-- Se puede correr más de una vez. Necesita la fase 14 (administradores).
-- Gratis: hasta 30 productos y un solo precio por mayor.
-- Pro: hasta 2000 productos y hasta 3 precios por mayor extra. Lo activa el administrador.

alter table public.tiendas add column if not exists plan text not null default 'gratis' check (plan in ('gratis', 'pro'));
alter table public.tiendas add column if not exists plan_hasta timestamptz;        -- null = sin fecha de fin
alter table public.tiendas add column if not exists plan_solicitado timestamptz;   -- el dueño pidió el plan Pro

-- Plan vigente de una tienda (si el Pro venció, vuelve a Gratis)
create or replace function public.pm_plan_de(p_tienda uuid)
returns text
language sql stable security definer set search_path = public as $$
  select case when t.plan = 'pro' and (t.plan_hasta is null or t.plan_hasta > now()) then 'pro' else 'gratis' end
  from public.tiendas t where t.id = p_tienda
$$;
revoke all on function public.pm_plan_de(uuid) from public;
grant execute on function public.pm_plan_de(uuid) to anon, authenticated;

create or replace function public.pm_limite_productos(p_plan text)
returns int
language sql immutable as $$
  select case when p_plan = 'pro' then 2000 else 30 end
$$;

-- El dueño no puede pausar su tienda ni cambiarse de plan: solo el administrador (o las funciones de abajo).
create or replace function public.tiendas_proteger_pausa()
returns trigger
language plpgsql set search_path = public as $$
begin
  if current_user in ('anon', 'authenticated') then
    if tg_op = 'INSERT' then
      new.pausada := false; new.pausada_motivo := null; new.pausada_en := null;
      new.plan := 'gratis'; new.plan_hasta := null; new.plan_solicitado := null;
    elsif (new.pausada, new.pausada_motivo, new.pausada_en) is distinct from (old.pausada, old.pausada_motivo, old.pausada_en) then
      raise exception 'solo el administrador puede pausar una tienda';
    elsif (new.plan, new.plan_hasta, new.plan_solicitado) is distinct from (old.plan, old.plan_hasta, old.plan_solicitado) then
      raise exception 'solo el administrador puede cambiar el plan';
    end if;
  end if;
  return new;
end $$;

-- Límites del plan al agregar o editar productos (desde la app)
create or replace function public.productos_limites_plan()
returns trigger
language plpgsql set search_path = public as $$
declare v_plan text;
begin
  if current_user not in ('anon', 'authenticated') then return new; end if;
  v_plan := coalesce(public.pm_plan_de(new.tienda_id), 'gratis');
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
drop trigger if exists productos_limites_plan on public.productos;
create trigger productos_limites_plan before insert or update on public.productos
  for each row execute function public.productos_limites_plan();

-- El dueño pide el plan Pro (le aparece al administrador)
create or replace function public.pedir_plan_pro()
returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'sin sesión'; end if;
  update public.tiendas set plan_solicitado = now() where dueno = auth.uid();
  if not found then raise exception 'no tienes tienda'; end if;
end $$;
revoke all on function public.pedir_plan_pro() from public, anon;
grant execute on function public.pedir_plan_pro() to authenticated;

-- El administrador cambia el plan (p_hasta null = sin fecha de fin)
create or replace function public.admin_cambiar_plan(p_tienda uuid, p_plan text, p_hasta timestamptz default null)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.pm_es_admin() then raise exception 'sin permiso'; end if;
  if p_plan not in ('gratis', 'pro') then raise exception 'plan inválido'; end if;
  update public.tiendas set
    plan = p_plan,
    plan_hasta = case when p_plan = 'pro' then p_hasta end,
    plan_solicitado = null
  where id = p_tienda;
  if not found then raise exception 'tienda no existe'; end if;
end $$;
revoke all on function public.admin_cambiar_plan(uuid, text, timestamptz) from public, anon;
grant execute on function public.admin_cambiar_plan(uuid, text, timestamptz) to authenticated;

-- Resumen del administrador: ahora con el plan
drop function if exists public.admin_tiendas();
create function public.admin_tiendas()
returns table (
  id uuid, slug text, nombre text, creado timestamptz, correo text, correo_confirmado boolean, ultimo_ingreso timestamptz,
  productos int, productos_activos int, pedidos int, pedidos_30d int, ventas numeric, ventas_30d numeric,
  ultimo_pedido timestamptz, pausada boolean, pausada_motivo text, pausada_en timestamptz,
  plan text, plan_vigente text, plan_hasta timestamptz, plan_solicitado timestamptz
)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.pm_es_admin() then raise exception 'sin permiso'; end if;
  return query
  select t.id, t.slug, t.nombre, t.creado, u.email::text, u.email_confirmed_at is not null, u.last_sign_in_at,
    (select count(*)::int from public.productos p where p.tienda_id = t.id),
    (select count(*)::int from public.productos p where p.tienda_id = t.id and p.activo),
    coalesce(pe.pedidos, 0), coalesce(pe.pedidos_30d, 0), coalesce(pe.ventas, 0), coalesce(pe.ventas_30d, 0),
    pe.ultimo, t.pausada, t.pausada_motivo, t.pausada_en,
    t.plan, public.pm_plan_de(t.id), t.plan_hasta, t.plan_solicitado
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
    'pro', (select count(*) from public.tiendas t where public.pm_plan_de(t.id) = 'pro'),
    'piden_pro', (select count(*) from public.tiendas where plan_solicitado is not null),
    'pedidos_hoy', (select count(*) from public.pedidos where creado >= (date_trunc('day', now() at time zone 'America/Lima') at time zone 'America/Lima')),
    'pedidos_30d', (select count(*) from public.pedidos where creado > now() - interval '30 days'),
    'ventas_30d', (select coalesce(sum(total), 0) from public.pedidos where estado in ('pagado', 'enviado', 'entregado') and creado > now() - interval '30 days')
  );
end $$;
revoke all on function public.admin_totales() from public, anon;
grant execute on function public.admin_totales() to authenticated;

select 'ok' as fase15,
  (select count(*) from public.tiendas where plan = 'pro') as tiendas_pro,
  public.pm_limite_productos('gratis') as limite_gratis,
  public.pm_limite_productos('pro') as limite_pro;
