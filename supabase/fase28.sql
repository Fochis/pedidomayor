-- PedidoMayor · Fase 28: más herramientas para el administrador
-- Cobros anotados a mano, historial de acciones, crecimiento por semana y correo cuando una tienda pide Pro.
-- Se puede correr más de una vez. Necesita las fases 1 a 27.
-- Todo es privado: solo los administradores lo ven, siempre a través de funciones que revisan pm_es_admin().

-- ===== 1. Historial de acciones del administrador (solo se agrega, nunca se edita ni borra) =====
create table if not exists public.historial_admin (
  id            bigint generated always as identity primary key,
  admin         uuid,
  admin_correo  text,
  accion        text not null check (char_length(accion) <= 40),
  tienda_id     uuid,              -- sin llave foránea: el historial queda aunque la tienda se borre
  tienda_nombre text,
  detalle       text check (char_length(detalle) <= 300),
  creado        timestamptz not null default now()
);
create index if not exists historial_admin_creado on public.historial_admin (creado desc);
alter table public.historial_admin enable row level security;
revoke all on public.historial_admin from anon, authenticated;

create or replace function public.pm_anotar_admin(p_accion text, p_tienda uuid, p_detalle text)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into public.historial_admin (admin, admin_correo, accion, tienda_id, tienda_nombre, detalle)
  values (auth.uid(), (select email from auth.users where id = auth.uid()), p_accion, p_tienda,
          (select nombre from public.tiendas where id = p_tienda), left(p_detalle, 300));
end $$;
revoke all on function public.pm_anotar_admin(text, uuid, text) from public, anon, authenticated;

-- Pausas y cambios de plan hechos por un administrador quedan anotados solos
create or replace function public.pm_historial_tiendas()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not public.pm_es_admin() then return null; end if;
  if new.pausada is distinct from old.pausada then
    perform public.pm_anotar_admin(case when new.pausada then 'pausó tienda' else 'reactivó tienda' end, new.id,
      case when new.pausada then coalesce('Motivo: ' || new.pausada_motivo, 'Sin motivo') end);
  end if;
  if (new.plan, new.plan_hasta) is distinct from (old.plan, old.plan_hasta) then
    perform public.pm_anotar_admin('cambió plan', new.id,
      case when new.plan = 'pro' then 'Pro ' || coalesce('hasta ' || to_char(new.plan_hasta at time zone 'America/Lima', 'DD/MM/YYYY'), 'sin fecha de fin')
           else 'Gratis' end
      || ' (antes ' || case when old.plan = 'pro' then 'Pro' else 'Gratis' end || ')');
  end if;
  return null;
end $$;
revoke all on function public.pm_historial_tiendas() from public, anon, authenticated;
drop trigger if exists historial_tiendas on public.tiendas;
create trigger historial_tiendas after update of pausada, plan, plan_hasta on public.tiendas
  for each row execute function public.pm_historial_tiendas();

-- Borrar errores también queda anotado
create or replace function public.pm_historial_errores()
returns trigger language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not public.pm_es_admin() then return null; end if;
  select count(*) into n from borrados;
  if n > 0 then perform public.pm_anotar_admin('borró errores', null, n || ' error(es)'); end if;
  return null;
end $$;
revoke all on function public.pm_historial_errores() from public, anon, authenticated;
drop trigger if exists historial_errores on public.errores;
create trigger historial_errores after delete on public.errores
  referencing old table as borrados for each statement execute function public.pm_historial_errores();

create or replace function public.admin_historial()
returns table (id bigint, creado timestamptz, admin_correo text, accion text, tienda_id uuid, tienda_nombre text, detalle text)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
begin
  if not public.pm_es_admin() then raise exception 'sin permiso'; end if;
  return query select h.id, h.creado, h.admin_correo, h.accion, h.tienda_id, h.tienda_nombre, h.detalle
    from public.historial_admin h order by h.creado desc, h.id desc limit 500;
end $$;
revoke all on function public.admin_historial() from public, anon;
grant execute on function public.admin_historial() to authenticated;

-- ===== 2. Cobros: lo que cada tienda te pagó (anotado a mano; la app no cobra) =====
create table if not exists public.cobros (
  id             bigint generated always as identity primary key,
  tienda_id      uuid references public.tiendas(id) on delete set null,
  tienda_nombre  text not null check (char_length(tienda_nombre) <= 80),
  monto          numeric(10,2) not null check (monto > 0 and monto <= 100000),
  medio          text not null check (medio in ('Yape', 'Plin', 'Transferencia', 'Efectivo', 'Otro')),
  fecha          date not null default ((now() at time zone 'America/Lima')::date),
  nota           text check (char_length(nota) <= 200),
  registrado_por uuid,
  creado         timestamptz not null default now(),
  constraint cobros_fecha_valida check (fecha between date '2025-01-01' and date '2100-01-01')
);
create index if not exists cobros_fecha on public.cobros (fecha desc);
alter table public.cobros enable row level security;
revoke all on public.cobros from anon, authenticated;

create or replace function public.admin_cobros()
returns table (id bigint, tienda_id uuid, tienda_nombre text, slug text, monto numeric, medio text, fecha date, nota text, creado timestamptz)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
begin
  if not public.pm_es_admin() then raise exception 'sin permiso'; end if;
  return query select c.id, c.tienda_id, coalesce(t.nombre, c.tienda_nombre), t.slug, c.monto, c.medio, c.fecha, c.nota, c.creado
    from public.cobros c left join public.tiendas t on t.id = c.tienda_id
    order by c.fecha desc, c.id desc limit 2000;
end $$;
revoke all on function public.admin_cobros() from public, anon;
grant execute on function public.admin_cobros() to authenticated;

create or replace function public.admin_agregar_cobro(p_tienda uuid, p_monto numeric, p_medio text, p_fecha date, p_nota text default null)
returns bigint language plpgsql volatile security definer set search_path = public as $$
declare v_nombre text; v_id bigint; v_hoy date := (now() at time zone 'America/Lima')::date;
begin
  if not public.pm_es_admin() then raise exception 'sin permiso'; end if;
  perform public.pm_exigir_limite('cobro', 60, 3600, false);
  select nombre into v_nombre from public.tiendas where id = p_tienda;
  if v_nombre is null then raise exception 'tienda no existe'; end if;
  if p_fecha is null or p_fecha > v_hoy then raise exception 'fecha inválida'; end if;
  insert into public.cobros (tienda_id, tienda_nombre, monto, medio, fecha, nota, registrado_por)
  values (p_tienda, v_nombre, round(p_monto, 2), p_medio, p_fecha, nullif(left(trim(coalesce(p_nota, '')), 200), ''), auth.uid())
  returning id into v_id;
  perform public.pm_anotar_admin('anotó cobro', p_tienda,
    'S/ ' || to_char(round(p_monto, 2), 'FM999999990.00') || ' por ' || p_medio || ' del ' || to_char(p_fecha, 'DD/MM/YYYY'));
  return v_id;
end $$;
revoke all on function public.admin_agregar_cobro(uuid, numeric, text, date, text) from public, anon;
grant execute on function public.admin_agregar_cobro(uuid, numeric, text, date, text) to authenticated;

create or replace function public.admin_borrar_cobro(p_id bigint)
returns void language plpgsql volatile security definer set search_path = public as $$
declare c public.cobros;
begin
  if not public.pm_es_admin() then raise exception 'sin permiso'; end if;
  perform public.pm_exigir_limite('cobro_borrar', 30, 3600, false);
  delete from public.cobros where id = p_id returning * into c;
  if c.id is null then raise exception 'cobro no existe'; end if;
  perform public.pm_anotar_admin('borró cobro', c.tienda_id,
    'S/ ' || to_char(c.monto, 'FM999999990.00') || ' por ' || c.medio || ' del ' || to_char(c.fecha, 'DD/MM/YYYY') || ' (' || c.tienda_nombre || ')');
end $$;
revoke all on function public.admin_borrar_cobro(bigint) from public, anon;
grant execute on function public.admin_borrar_cobro(bigint) to authenticated;

-- ===== 3. Crecimiento por semana (lunes a domingo, hora de Lima) =====
create or replace function public.admin_crecimiento(p_semanas int default 12)
returns table (semana date, tiendas_nuevas int, pedidos int, ventas numeric, cobrado numeric)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare v_n int := least(greatest(coalesce(p_semanas, 12), 1), 52);
begin
  if not public.pm_es_admin() then raise exception 'sin permiso'; end if;
  return query
  with semanas as (
    select (date_trunc('week', (now() at time zone 'America/Lima')) - make_interval(weeks => g))::date as s
    from generate_series(0, v_n - 1) g
  )
  select s.s,
    (select count(*)::int from public.tiendas t where (t.creado at time zone 'America/Lima')::date between s.s and s.s + 6),
    (select count(*)::int from public.pedidos p where (p.creado at time zone 'America/Lima')::date between s.s and s.s + 6),
    (select coalesce(sum(p.total), 0) from public.pedidos p where p.estado in ('pagado', 'enviado', 'entregado')
       and (p.creado at time zone 'America/Lima')::date between s.s and s.s + 6),
    (select coalesce(sum(c.monto), 0) from public.cobros c where c.fecha between s.s and s.s + 6)
  from semanas s order by s.s;
end $$;
revoke all on function public.admin_crecimiento(int) from public, anon;
grant execute on function public.admin_crecimiento(int) to authenticated;

-- ===== 4. Correo a los administradores cuando una tienda pide Pro (solo la primera vez) =====
create or replace function public.tiendas_avisar_pide_pro()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_clave text; v_para jsonb; v_dueno text;
begin
  begin
    if new.plan_solicitado is null or old.plan_solicitado is not null then return null; end if;
    select jsonb_agg(jsonb_build_object('email', u.email)) into v_para
      from public.admins a join auth.users u on u.id = a.usuario where u.email is not null;
    select email into v_dueno from auth.users where id = new.dueno;
    select decrypted_secret into v_clave from vault.decrypted_secrets where name = 'brevo_api_key' limit 1;
    if v_para is null or coalesce(v_clave, '') = '' then return null; end if;
    perform net.http_post(
      url := 'https://api.brevo.com/v3/smtp/email',
      headers := jsonb_build_object('api-key', v_clave, 'content-type', 'application/json', 'accept', 'application/json'),
      body := jsonb_build_object(
        'sender', jsonb_build_object('name', 'PedidoMayor', 'email', 'floraapaza.contacto@gmail.com'),
        'to', v_para,
        'subject', '⭐ ' || new.nombre || ' pide el plan Pro',
        'htmlContent', '<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;color:#1d1116">'
          || '<h2 style="color:#b0124f">⭐ Una tienda pide el plan Pro</h2>'
          || '<p><b>' || pm_html(new.nombre) || '</b> (pedidomayor.vercel.app/' || pm_html(new.slug) || ')<br>'
          || 'Dueño: ' || pm_html(coalesce(v_dueno, '—')) || '</p>'
          || '<p>Escríbele para acordar el pago. Cuando te pague, activa el Pro y anota el cobro en Administración.</p>'
          || '<p style="text-align:center;margin:24px 0"><a href="https://pedidomayor.vercel.app/admin" '
          || 'style="background:#b0124f;color:#fff;padding:12px 22px;border-radius:12px;text-decoration:none;font-weight:bold">Abrir Administración</a></p></div>'
      )
    );
  exception when others then
    raise warning 'aviso de pedido Pro no enviado: %', sqlerrm;
  end;
  return null;
end $$;
revoke all on function public.tiendas_avisar_pide_pro() from public, anon, authenticated;
drop trigger if exists tiendas_pide_pro on public.tiendas;
create trigger tiendas_pide_pro after update of plan_solicitado on public.tiendas
  for each row execute function public.tiendas_avisar_pide_pro();

select 'ok' as fase28,
  (select count(*) from pg_proc where pronamespace = 'public'::regnamespace
     and proname in ('admin_historial', 'admin_cobros', 'admin_agregar_cobro', 'admin_borrar_cobro', 'admin_crecimiento')) as funciones,
  (select count(*) from pg_trigger where tgname in ('historial_tiendas', 'historial_errores', 'tiendas_pide_pro')) as disparadores,
  has_table_privilege('authenticated', 'public.cobros', 'select') as usuario_lee_cobros,
  has_table_privilege('authenticated', 'public.historial_admin', 'select') as usuario_lee_historial;
