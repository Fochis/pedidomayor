-- PedidoMayor · Fase 33: historial de movimientos de stock
-- Se puede correr más de una vez. Necesita las fases 31 y 32.
--
-- Cada vez que cambia el stock de un producto (o de una talla/color) queda anotado:
-- antes, después, cuánto cambió, por qué (pedido, cancelado, reabierto, ajuste a mano…),
-- el código del pedido y quién lo hizo. Lo ve solo el equipo de la tienda; nadie lo puede editar.
-- Se guardan 180 días (una tarea diaria borra lo más antiguo).

-- 1) Tabla
create table if not exists public.stock_movimientos (
  id          bigint generated always as identity primary key,
  tienda_id   uuid not null references public.tiendas (id) on delete cascade,
  producto_id uuid,                      -- sin FK: si se borra el producto, el historial queda con su nombre
  variante_id uuid,
  producto    text not null,
  variante    text,                      -- "M · Negro"
  antes       int,                       -- null = no controlaba stock
  despues     int,
  cambio      int not null,
  motivo      text not null check (motivo in ('pedido', 'cancelado', 'cancelado_solo', 'reabierto', 'pagado', 'ajuste')),
  pedido      text,                      -- código del pedido, si vino de uno
  usuario     uuid,
  usuario_nombre text,
  creado      timestamptz not null default now()
);
create index if not exists stock_movimientos_tienda on public.stock_movimientos (tienda_id, creado desc);
create index if not exists stock_movimientos_creado on public.stock_movimientos (creado);

revoke all on public.stock_movimientos from anon, authenticated;
grant select on public.stock_movimientos to authenticated;   -- solo leer; lo escriben los triggers
alter table public.stock_movimientos enable row level security;
drop policy if exists "movimientos: ver los de mi tienda" on public.stock_movimientos;
create policy "movimientos: ver los de mi tienda" on public.stock_movimientos for select to authenticated
  using (public.pm_es_equipo(tienda_id));

-- 2) Anotar: trigger en productos y variantes cuando cambia "stock".
--    El motivo lo dejan registrar_pedido y pedidos_ajustar_stock en la variable de la transacción "pm.motivo"
--    ("motivo|CODIGO"); si no hay, es un ajuste a mano.
create or replace function public.pm_anotar_stock()
returns trigger
language plpgsql security definer set search_path = public as $$
declare
  j jsonb := to_jsonb(new);
  m text := nullif(current_setting('pm.motivo', true), '');
  v_tienda uuid; v_producto uuid; v_variante uuid; v_nombre text; v_var text;
begin
  if old.stock is not distinct from new.stock then return null; end if;
  if tg_table_name = 'productos' then
    -- Con tallas/colores el total lo mueve la suma: ya se anotó cada talla
    if exists (select 1 from public.variantes where producto_id = (j->>'id')::uuid) then return null; end if;
    v_tienda := (j->>'tienda_id')::uuid; v_producto := (j->>'id')::uuid; v_nombre := j->>'nombre';
  else
    v_variante := (j->>'id')::uuid; v_producto := (j->>'producto_id')::uuid;
    v_var := concat_ws(' · ', j->>'talla', j->>'color');
    select tienda_id, nombre into v_tienda, v_nombre from public.productos where id = v_producto;
    if v_tienda is null then return null; end if;   -- el producto se está borrando
  end if;
  insert into public.stock_movimientos (tienda_id, producto_id, variante_id, producto, variante, antes, despues, cambio,
                                        motivo, pedido, usuario, usuario_nombre)
  values (v_tienda, v_producto, v_variante, v_nombre, v_var, old.stock, new.stock,
          coalesce(new.stock, 0) - coalesce(old.stock, 0),
          coalesce(nullif(split_part(m, '|', 1), ''), 'ajuste'), nullif(split_part(coalesce(m, ''), '|', 2), ''),
          auth.uid(), (select nombre from public.perfiles where usuario = auth.uid()));
  return null;
end $$;
revoke all on function public.pm_anotar_stock() from public, anon, authenticated;

drop trigger if exists productos_anotar_stock on public.productos;
create trigger productos_anotar_stock after update of stock on public.productos
  for each row execute function public.pm_anotar_stock();
drop trigger if exists variantes_anotar_stock on public.variantes;
create trigger variantes_anotar_stock after update of stock on public.variantes
  for each row execute function public.pm_anotar_stock();

-- 3) registrar_pedido avisa el motivo ("pedido|CODIGO") antes de apartar
do $$
declare d text;
begin
  d := pg_get_functiondef('public.registrar_pedido(text,text,jsonb,jsonb)'::regprocedure);
  if position('pm.motivo' in d) = 0 then
    d := replace(d, '  -- 1) Revisar cada línea, apartar el stock',
      E'  perform set_config(''pm.motivo'', ''pedido|'' || v_codigo, true);\n  -- 1) Revisar cada línea, apartar el stock');
    d := replace(d, '  insert into public.pedidos_limite (tienda_id',
      E'  perform set_config(''pm.motivo'', '''', true);   -- lo que siga en esta transacción ya no es del pedido\n  insert into public.pedidos_limite (tienda_id');
    if (length(d) - length(replace(d, 'pm.motivo', ''))) / length('pm.motivo') <> 2 then
      raise exception 'no se encontró dónde anotar el motivo en registrar_pedido';
    end if;
    execute d;
  end if;
end $$;
revoke all on function public.registrar_pedido(text, text, jsonb, jsonb) from public;
grant execute on function public.registrar_pedido(text, text, jsonb, jsonb) to anon, authenticated;

-- 4) Cambio de estado: avisa el motivo (cancelado, cancelado solo, reabierto o pagado de un pedido viejo)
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
  perform set_config('pm.motivo',
    (case when signo = 1 and new.cancelado_solo then 'cancelado_solo'
          when signo = 1 then 'cancelado'
          when old.estado = 'cancelado' then 'reabierto'
          else 'pagado' end) || '|' || new.codigo, true);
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
  perform set_config('pm.motivo', '', true);
  return new;
end $$;
revoke execute on function public.pedidos_ajustar_stock() from public, anon, authenticated;

-- 5) Limpieza diaria (4:30 a. m. en Perú): se guardan 180 días
create or replace function public.pm_limpiar_movimientos()
returns int
language sql security definer set search_path = public as $$
  with b as (delete from public.stock_movimientos where creado < now() - interval '180 days' returning 1)
  select count(*)::int from b
$$;
revoke all on function public.pm_limpiar_movimientos() from public, anon, authenticated;
select cron.unschedule(jobid) from cron.job where jobname = 'pedidomayor-limpiar-movimientos';
select cron.schedule('pedidomayor-limpiar-movimientos', '30 9 * * *', 'select public.pm_limpiar_movimientos()');

select 'ok' as fase33,
  (select count(*) from pg_proc where proname = 'registrar_pedido' and pg_get_functiondef(oid) like '%pm.motivo%') as pedido_anota_motivo,
  (select count(*) from cron.job where jobname like 'pedidomayor-%') as tareas,
  has_table_privilege('anon', 'public.stock_movimientos', 'select') as anon_lee,
  has_table_privilege('authenticated', 'public.stock_movimientos', 'insert') as usuario_escribe,
  has_function_privilege('authenticated', 'public.pm_anotar_stock()', 'execute') as usuario_anota;
