-- PedidoMayor · Fase 31: el stock se aparta apenas llega el pedido
-- Se puede correr más de una vez. Necesita las fases 4, 7, 13, 14 y 25.
--
-- Antes: el stock bajaba recién al marcar el pedido como "pagado". Si quedaban 10 y dos clientes
-- pedían 10 cada uno antes de que la tienda confirmara el pago, se vendía dos veces lo mismo.
-- Ahora: registrar_pedido descuenta (aparta) el stock en el mismo momento en que guarda el pedido.
--   · Cancelar el pedido → el stock vuelve.
--   · Reabrir un pedido cancelado → se vuelve a apartar (si ya no alcanza, no deja reabrirlo).
--   · Los pedidos "nuevo" que ya existían antes de esta fase no tenían nada apartado:
--     se descuentan como antes, al marcarlos pagados.
-- Cada producto/talla se bloquea mientras se guarda el pedido, así dos pedidos a la vez no toman las mismas unidades.
-- Si el cliente pidió más de lo que quedaba, la línea guarda "pidio" (lo que quería) para que la tienda lo vea.

create or replace function public.registrar_pedido(p_slug text, p_codigo text, p_items jsonb, p_cliente jsonb)
returns text
language plpgsql security definer set search_path = public as $$
declare
  t public.tiendas;
  p public.productos;
  v public.variantes;
  it jsonb;
  cant int;
  pidio int;
  precio numeric;
  filas int;
  v_lineas jsonb := '[]'::jsonb;   -- líneas ya revisadas (producto, variante, cantidad)
  v_por_producto jsonb := '{}'::jsonb;
  v_items jsonb := '[]'::jsonb;
  v_total numeric := 0;
  v_ahorro numeric := 0;
  v_unid int := 0;
  v_tiene_variantes boolean;
  v_etiqueta text;
  v_codigo text := upper(coalesce(p_codigo, ''));
  v_nombre text := regexp_replace(trim(coalesce(p_cliente->>'nombre', '')), '\s+', ' ', 'g');
  v_celular text := regexp_replace(coalesce(p_cliente->>'celular', ''), '\D', '', 'g');
  v_ciudad text := trim(coalesce(p_cliente->>'ciudad', ''));
  v_agencia text := trim(coalesce(p_cliente->>'agencia', ''));
  v_pago text := trim(coalesce(p_cliente->>'pago', ''));
  v_ip text := public.pm_ip();
  v_huella text;
begin
  select * into t from public.tiendas where slug = p_slug;
  if not found then raise exception 'tienda no existe'; end if;

  -- Datos del cliente (los mismos que pide el formulario)
  if char_length(v_nombre) < 5 or char_length(v_nombre) > 80 or position(' ' in v_nombre) = 0 then raise exception 'nombre inválido'; end if;
  if v_celular !~ '^9[0-9]{8}$' then raise exception 'celular inválido'; end if;
  if char_length(v_ciudad) not between 2 and 40 then raise exception 'ciudad inválida'; end if;
  if not (v_pago = any (t.pagos) or (cardinality(t.pagos) = 0 and v_pago = 'Yape')) then raise exception 'pago inválido'; end if;
  if not (v_agencia = any (t.agencias) or (cardinality(t.agencias) = 0 and v_agencia = 'Otra agencia')) then raise exception 'agencia inválida'; end if;
  if v_codigo !~ '^[A-Z0-9]{6,10}$' then raise exception 'código inválido'; end if;

  -- El mismo pedido enviado otra vez (por ejemplo, al reintentar): ya está guardado, no se aparta dos veces
  if exists (select 1 from public.pedidos where tienda_id = t.id and codigo = v_codigo) then return v_codigo; end if;

  -- Límites: por celular en la tienda, por conexión y por tienda al día
  v_huella := encode(sha256(convert_to(trim(v_ip) || ':pedidomayor', 'UTF8')), 'hex');
  delete from public.pedidos_limite where creado < now() - interval '1 day';
  if (select count(*) from public.pedidos_limite where tienda_id = t.id and celular = v_celular and creado > now() - interval '1 hour') >= 5
     or (select count(*) from public.pedidos_limite where ip_huella = v_huella and creado > now() - interval '1 hour') >= 60
     or (select count(*) from public.pedidos_limite where tienda_id = t.id and creado > now() - interval '1 day') >= 300 then
    raise exception 'demasiados pedidos, intenta más tarde';
  end if;

  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 or jsonb_array_length(p_items) > 200 then
    raise exception 'pedido vacío';
  end if;

  -- 1) Revisar cada línea, apartar el stock y sumar unidades por producto
  for it in select * from jsonb_array_elements(p_items) loop
    pidio := least(greatest(coalesce((it->>'cantidad')::int, 0), 0), 100000);
    if pidio = 0 then continue; end if;
    -- "for update": si llega otro pedido del mismo producto al mismo tiempo, espera a que este termine
    select * into p from public.productos where id = (it->>'producto_id')::uuid and tienda_id = t.id and activo for update;
    if not found then continue; end if;
    v_tiene_variantes := exists (select 1 from public.variantes where producto_id = p.id);
    v_etiqueta := null;
    cant := pidio;
    if v_tiene_variantes then
      if coalesce(it->>'variante_id', '') = '' then continue; end if;   -- hay que elegir talla/color
      select * into v from public.variantes where id = (it->>'variante_id')::uuid and producto_id = p.id for update;
      if not found then continue; end if;
      v_etiqueta := concat_ws(' · ', v.talla, v.color);
      if v.stock is not null then
        cant := least(cant, v.stock);
        if cant > 0 then update public.variantes set stock = stock - cant where id = v.id; end if;
      end if;
    elsif p.stock is not null then
      cant := least(cant, p.stock);
      if cant > 0 then update public.productos set stock = stock - cant where id = p.id; end if;
    end if;
    -- Se guarda aunque no quede nada (cantidad 0), para que la tienda vea lo que el cliente quería
    v_lineas := v_lineas || jsonb_build_object('producto_id', p.id, 'variante_id', case when v_tiene_variantes then v.id end,
                                               'variante', v_etiqueta, 'cantidad', cant,
                                               'pidio', case when cant < pidio then pidio end);
    v_por_producto := jsonb_set(v_por_producto, array[p.id::text],
                                to_jsonb(coalesce((v_por_producto->>p.id::text)::int, 0) + cant));
  end loop;

  -- 2) Poner precios (por mayor según el total del producto)
  for it in select * from jsonb_array_elements(v_lineas) loop
    select * into p from public.productos where id = (it->>'producto_id')::uuid;
    cant := (it->>'cantidad')::int;
    precio := public.pm_precio(p.precio_menor, p.precio_mayor, p.minimo_mayor, p.escalas, (v_por_producto->>p.id::text)::int);
    v_items := v_items || jsonb_strip_nulls(jsonb_build_object(
      'producto_id', p.id, 'variante_id', it->'variante_id', 'variante', it->'variante',
      'nombre', p.nombre, 'cantidad', cant, 'pidio', it->'pidio', 'precio', precio,
      'por_mayor', (v_por_producto->>p.id::text)::int >= p.minimo_mayor, 'subtotal', cant * precio));
    v_total := v_total + cant * precio;
    v_ahorro := v_ahorro + cant * (p.precio_menor - precio);
    v_unid := v_unid + cant;
  end loop;
  if v_unid = 0 then raise exception 'pedido vacío'; end if;   -- nada disponible: se deshace todo

  insert into public.pedidos_limite (tienda_id, celular, ip_huella) values (t.id, v_celular, v_huella);

  -- stock_descontado = true: este pedido ya tiene su stock apartado
  insert into public.pedidos (codigo, tienda_id, cliente_nombre, cliente_celular, ciudad, agencia, pago, items, unidades, total, ahorro, stock_descontado)
  values (v_codigo, t.id, v_nombre, v_celular, v_ciudad, v_agencia, v_pago, v_items, v_unid, v_total, v_ahorro, true)
  on conflict (tienda_id, codigo) do nothing;
  get diagnostics filas = row_count;
  -- Llegó dos veces al mismo tiempo: el otro ya se guardó; este se deshace (no aparta dos veces)
  if filas = 0 then raise exception 'pedido repetido'; end if;
  return v_codigo;
end $$;
revoke all on function public.registrar_pedido(text, text, jsonb, jsonb) from public;
grant execute on function public.registrar_pedido(text, text, jsonb, jsonb) to anon, authenticated;

-- Cambio de estado: mientras el pedido no esté cancelado, su stock está apartado.
create or replace function public.pedidos_ajustar_stock()
returns trigger
language plpgsql security definer set search_path = public as $$
declare it jsonb; signo int; falta text;
begin
  new.actualizado := now();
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

select 'ok' as fase31,
  (select count(*) from pg_proc where proname = 'registrar_pedido' and pg_get_functiondef(oid) like '%stock_descontado)%') as pedido_aparta_stock,
  (select count(*) from pg_proc where proname = 'registrar_pedido' and pg_get_functiondef(oid) like '%pm_ip()%') as pedido_con_ip_real,
  has_function_privilege('anon', 'public.registrar_pedido(text,text,jsonb,jsonb)', 'execute') as anon_puede_pedir,
  has_function_privilege('anon', 'public.pedidos_ajustar_stock()', 'execute') as anon_ajusta_stock;
