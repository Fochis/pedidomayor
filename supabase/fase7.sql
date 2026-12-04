-- PedidoMayor · Fase 7: tallas y colores (variantes) con stock propio
-- Se puede correr más de una vez.

-- Cada fila es una combinación de un producto: talla, color o ambos.
create table if not exists public.variantes (
  id          uuid primary key default gen_random_uuid(),
  producto_id uuid not null references public.productos (id) on delete cascade,
  talla       text check (talla is null or char_length(talla) between 1 and 20),
  color       text check (color is null or char_length(color) between 1 and 30),
  stock       int check (stock is null or stock >= 0),   -- null = sin control de stock
  orden       int not null default 0,
  check (talla is not null or color is not null),
  unique nulls not distinct (producto_id, talla, color)
);
create index if not exists variantes_producto on public.variantes (producto_id);

revoke all on public.variantes from anon, authenticated;   -- Supabase da todo por defecto; dejamos solo lo necesario
grant select on public.variantes to anon, authenticated;
grant insert, update, delete on public.variantes to authenticated;
alter table public.variantes enable row level security;
-- Los visitantes solo leen catálogos: sin permiso de escritura en tiendas ni productos (además de RLS)
revoke insert, update, delete, truncate, references, trigger on public.tiendas, public.productos from anon;

drop policy if exists "variantes: ver" on public.variantes;
create policy "variantes: ver" on public.variantes for select using (
  exists (
    select 1 from public.productos p join public.tiendas t on t.id = p.tienda_id
    where p.id = producto_id and (p.activo or t.dueno = auth.uid())
  )
);

drop policy if exists "variantes: manejar las mias" on public.variantes;
create policy "variantes: manejar las mias" on public.variantes for all to authenticated
  using (exists (
    select 1 from public.productos p join public.tiendas t on t.id = p.tienda_id
    where p.id = producto_id and t.dueno = auth.uid()))
  with check (exists (
    select 1 from public.productos p join public.tiendas t on t.id = p.tienda_id
    where p.id = producto_id and t.dueno = auth.uid()));

-- El stock del producto es la suma de sus variantes (así el resumen y las alertas siguen funcionando).
create or replace function public.variantes_sumar_stock()
returns trigger
language plpgsql security definer set search_path = public as $$
declare v_producto uuid := coalesce(new.producto_id, old.producto_id);
begin
  update public.productos p set stock = s.total
  from (
    select case when count(*) filter (where stock is not null) = 0 then null
                else sum(coalesce(stock, 0))::int end as total
    from public.variantes where producto_id = v_producto
    having count(*) > 0
  ) s
  where p.id = v_producto;
  return null;
end $$;

drop trigger if exists variantes_stock on public.variantes;
create trigger variantes_stock after insert or update or delete on public.variantes
  for each row execute function public.variantes_sumar_stock();

-- Registrar pedido: ahora acepta variante_id. El precio por mayor se calcula con el total
-- de unidades del producto (sumando todas sus tallas y colores: "docena surtida").
create or replace function public.registrar_pedido(p_slug text, p_codigo text, p_items jsonb, p_cliente jsonb)
returns text
language plpgsql security definer set search_path = public as $$
declare
  t public.tiendas;
  p public.productos;
  v public.variantes;
  it jsonb;
  cant int;
  precio numeric;
  v_lineas jsonb := '[]'::jsonb;   -- líneas ya revisadas (producto, variante, cantidad)
  v_por_producto jsonb := '{}'::jsonb;
  v_items jsonb := '[]'::jsonb;
  v_total numeric := 0;
  v_ahorro numeric := 0;
  v_unid int := 0;
  v_tiene_variantes boolean;
  v_etiqueta text;
  v_nombre text := regexp_replace(trim(coalesce(p_cliente->>'nombre', '')), '\s+', ' ', 'g');
  v_celular text := regexp_replace(coalesce(p_cliente->>'celular', ''), '\D', '', 'g');
  v_ciudad text := trim(coalesce(p_cliente->>'ciudad', ''));
  v_agencia text := trim(coalesce(p_cliente->>'agencia', ''));
  v_pago text := trim(coalesce(p_cliente->>'pago', ''));
  v_ip text := split_part(coalesce(current_setting('request.headers', true)::json->>'x-forwarded-for', 'sin-ip'), ',', 1);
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

  -- Límites: por celular en la tienda, por conexión y por tienda al día
  v_huella := encode(sha256(convert_to(trim(v_ip) || ':pedidomayor', 'UTF8')), 'hex');
  delete from public.pedidos_limite where creado < now() - interval '1 day';
  if (select count(*) from public.pedidos_limite where tienda_id = t.id and celular = v_celular and creado > now() - interval '1 hour') >= 5
     or (select count(*) from public.pedidos_limite where ip_huella = v_huella and creado > now() - interval '1 hour') >= 15
     or (select count(*) from public.pedidos_limite where tienda_id = t.id and creado > now() - interval '1 day') >= 300 then
    raise exception 'demasiados pedidos, intenta más tarde';
  end if;

  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 or jsonb_array_length(p_items) > 200 then
    raise exception 'pedido vacío';
  end if;

  -- 1) Revisar cada línea y sumar unidades por producto
  for it in select * from jsonb_array_elements(p_items) loop
    cant := least(greatest(coalesce((it->>'cantidad')::int, 0), 0), 100000);
    if cant = 0 then continue; end if;
    select * into p from public.productos where id = (it->>'producto_id')::uuid and tienda_id = t.id and activo;
    if not found then continue; end if;
    v_tiene_variantes := exists (select 1 from public.variantes where producto_id = p.id);
    v_etiqueta := null;
    if v_tiene_variantes then
      if coalesce(it->>'variante_id', '') = '' then continue; end if;   -- hay que elegir talla/color
      select * into v from public.variantes where id = (it->>'variante_id')::uuid and producto_id = p.id;
      if not found then continue; end if;
      if v.stock is not null then cant := least(cant, v.stock); end if;
      v_etiqueta := concat_ws(' · ', v.talla, v.color);
    elsif p.stock is not null then
      cant := least(cant, p.stock);
    end if;
    if cant = 0 then continue; end if;
    v_lineas := v_lineas || jsonb_build_object('producto_id', p.id, 'variante_id', case when v_tiene_variantes then v.id end,
                                               'variante', v_etiqueta, 'cantidad', cant);
    v_por_producto := jsonb_set(v_por_producto, array[p.id::text],
                                to_jsonb(coalesce((v_por_producto->>p.id::text)::int, 0) + cant));
  end loop;

  -- 2) Poner precios (por mayor según el total del producto)
  for it in select * from jsonb_array_elements(v_lineas) loop
    select * into p from public.productos where id = (it->>'producto_id')::uuid;
    cant := (it->>'cantidad')::int;
    precio := case when (v_por_producto->>p.id::text)::int >= p.minimo_mayor then p.precio_mayor else p.precio_menor end;
    v_items := v_items || jsonb_strip_nulls(jsonb_build_object(
      'producto_id', p.id, 'variante_id', it->'variante_id', 'variante', it->'variante',
      'nombre', p.nombre, 'cantidad', cant, 'precio', precio,
      'por_mayor', (v_por_producto->>p.id::text)::int >= p.minimo_mayor, 'subtotal', cant * precio));
    v_total := v_total + cant * precio;
    v_ahorro := v_ahorro + cant * (p.precio_menor - precio);
    v_unid := v_unid + cant;
  end loop;
  if v_unid = 0 then raise exception 'pedido vacío'; end if;

  insert into public.pedidos_limite (tienda_id, celular, ip_huella) values (t.id, v_celular, v_huella);

  insert into public.pedidos (codigo, tienda_id, cliente_nombre, cliente_celular, ciudad, agencia, pago, items, unidades, total, ahorro)
  values (upper(p_codigo), t.id, v_nombre, v_celular, v_ciudad, v_agencia, v_pago, v_items, v_unid, v_total, v_ahorro)
  on conflict (tienda_id, codigo) do nothing;
  return upper(p_codigo);
end $$;
revoke all on function public.registrar_pedido(text, text, jsonb, jsonb) from public;
grant execute on function public.registrar_pedido(text, text, jsonb, jsonb) to anon, authenticated;

-- Descontar / devolver stock: si la línea tiene talla o color, se mueve el stock de esa variante.
create or replace function public.pedidos_ajustar_stock()
returns trigger
language plpgsql security definer set search_path = public as $$
declare it jsonb; signo int;
begin
  new.actualizado := now();
  if new.estado in ('pagado', 'enviado', 'entregado') and not old.stock_descontado then
    signo := -1;
    new.stock_descontado := true;
  elsif new.estado in ('nuevo', 'cancelado') and old.stock_descontado then
    signo := 1;
    new.stock_descontado := false;
  else
    return new;
  end if;
  for it in select * from jsonb_array_elements(new.items) loop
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

select 'ok' as fase7, has_table_privilege('anon', 'public.variantes', 'select') as anon_ve_variantes,
       has_table_privilege('anon', 'public.variantes', 'insert') as anon_crea_variantes;
