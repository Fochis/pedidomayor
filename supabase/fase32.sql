-- PedidoMayor · Fase 32: los pedidos sin pagar se cancelan solos
-- Se puede correr más de una vez. Necesita la fase 31.
--
-- Desde la fase 31 cada pedido "nuevo" aparta stock. Si el cliente nunca paga (o el pedido era falso),
-- esas unidades quedarían bloqueadas. Ahora, cada hora, la base cancela los pedidos "nuevo"
-- que pasaron los días que eligió la tienda (3 por defecto) y devuelve sus unidades.
--   · No se cancelan los pedidos que ya tienen comprobante de pago subido: esos los revisa la tienda.
--   · La tienda puede elegir 1 a 30 días, o apagarlo (null = nunca).
--   · El pedido queda marcado "cancelado_solo" para que el panel lo explique; si la tienda lo reabre, se quita la marca.

-- 1) Ajuste por tienda y marca en el pedido
alter table public.tiendas add column if not exists cancelar_sin_pago_dias int default 3;
alter table public.tiendas drop constraint if exists tiendas_cancelar_sin_pago_dias;
alter table public.tiendas add constraint tiendas_cancelar_sin_pago_dias
  check (cancelar_sin_pago_dias is null or cancelar_sin_pago_dias between 1 and 30);
alter table public.pedidos add column if not exists cancelado_solo boolean not null default false;
-- (los usuarios solo pueden cambiar estado y guía de un pedido: no pueden tocar cancelado_solo)

-- 2) Al salir de "cancelado" (Reabrir) se quita la marca
create or replace function public.pedidos_ajustar_stock()
returns trigger
language plpgsql security definer set search_path = public as $$
declare it jsonb; signo int; falta text;
begin
  new.actualizado := now();
  if new.estado <> 'cancelado' then new.cancelado_solo := false; end if;
  if new.estado <> 'cancelado' and not old.stock_descontado then
    signo := -1;
    new.stock_descontado := true;
    -- Reabrir un pedido cancelado: si mientras tanto se vendió, no alcanza y no se reabre
    if old.estado = 'cancelado' then
      select string_agg(distinct concat_ws(' ', i->>'nombre', i->>'variante'), ', ') into falta
      from jsonb_array_elements(new.items) i
      where coalesce((i->>'cantidad')::int, 0) > 0
        and (case when coalesce(i->>'variante_id', '') <> ''
                  then (select stock from public.variantes where id = (i->>'variante_id')::uuid)
                  else (select stock from public.productos where id = (i->>'producto_id')::uuid) end) < (i->>'cantidad')::int;
      if falta is not null then raise exception 'sin stock para reabrir: %', falta; end if;
    end if;
  elsif new.estado = 'cancelado' and old.stock_descontado then
    signo := 1;
    new.stock_descontado := false;
  else
    return new;
  end if;
  for it in select * from jsonb_array_elements(new.items) loop
    if coalesce((it->>'cantidad')::int, 0) = 0 then continue; end if;
    if coalesce(it->>'variante_id', '') <> '' then
      update public.variantes set stock = greatest(stock + signo * (it->>'cantidad')::int, 0)
      where id = (it->>'variante_id')::uuid and stock is not null;
    else
      update public.productos set stock = greatest(stock + signo * (it->>'cantidad')::int, 0)
      where id = (it->>'producto_id')::uuid and stock is not null;
    end if;
  end loop;
  return new;
end $$;
revoke execute on function public.pedidos_ajustar_stock() from public, anon, authenticated;

-- 3) La tarea: cancela y devuelve el stock (el trigger de arriba lo devuelve). Solo la usa el reloj de la base.
create or replace function public.pm_cancelar_sin_pago()
returns int
language sql security definer set search_path = public as $$
  with c as (
    update public.pedidos p set estado = 'cancelado', cancelado_solo = true
    from public.tiendas t
    where t.id = p.tienda_id
      and p.estado = 'nuevo'
      and p.comprobante is null
      and t.cancelar_sin_pago_dias is not null
      and p.creado < now() - make_interval(days => t.cancelar_sin_pago_dias)
    returning 1
  )
  select count(*)::int from c
$$;
revoke all on function public.pm_cancelar_sin_pago() from public, anon, authenticated;

-- 4) Reloj: cada hora, al minuto 15 (pg_cron viene incluido en Supabase, también en el plan gratis)
create extension if not exists pg_cron;
select cron.unschedule(jobid) from cron.job where jobname = 'pedidomayor-cancelar-sin-pago';
select cron.schedule('pedidomayor-cancelar-sin-pago', '15 * * * *', 'select public.pm_cancelar_sin_pago()');

select 'ok' as fase32,
  (select count(*) from cron.job where jobname = 'pedidomayor-cancelar-sin-pago') as tarea_programada,
  (select string_agg(slug || '=' || coalesce(cancelar_sin_pago_dias::text, 'nunca'), ', ') from public.tiendas) as dias_por_tienda,
  has_function_privilege('anon', 'public.pm_cancelar_sin_pago()', 'execute') as anon_cancela,
  has_function_privilege('authenticated', 'public.pm_cancelar_sin_pago()', 'execute') as usuario_cancela,
  has_column_privilege('authenticated', 'public.pedidos', 'cancelado_solo', 'update') as usuario_cambia_marca;
