-- PedidoMayor · Fase 13: más de un precio por mayor (escalas)
-- Se puede correr más de una vez.
-- El primer precio por mayor sigue en precio_mayor / minimo_mayor. Las escalas extra van en `escalas`:
--   [{"desde": 50, "precio": 10}, {"desde": 100, "precio": 9}]  (hasta 3, cada una con más unidades y menor precio)

-- ¿Las escalas son válidas? Ordenadas, cada una con más unidades y precio más bajo que la anterior.
create or replace function public.pm_escalas_validas(p_escalas jsonb, p_minimo int, p_precio_mayor numeric)
returns boolean
language plpgsql immutable set search_path = public as $$
declare e jsonb; v_desde int := p_minimo; v_precio numeric := p_precio_mayor; d int; pr numeric;
begin
  if p_escalas is null then return false; end if;
  if jsonb_typeof(p_escalas) <> 'array' or jsonb_array_length(p_escalas) > 3 then return false; end if;
  for e in select * from jsonb_array_elements(p_escalas) loop
    if jsonb_typeof(e) <> 'object' or jsonb_typeof(e->'desde') <> 'number' or jsonb_typeof(e->'precio') <> 'number' then return false; end if;
    d := (e->>'desde')::numeric; pr := (e->>'precio')::numeric;
    if d <> (e->>'desde')::numeric or d <= v_desde or d > 100000 or pr <= 0 or pr >= v_precio or pr <> round(pr, 2) then return false; end if;
    v_desde := d; v_precio := pr;
  end loop;
  return true;
exception when others then
  return false;
end $$;

alter table public.productos add column if not exists escalas jsonb not null default '[]'::jsonb;
alter table public.productos drop constraint if exists productos_escalas_validas;
alter table public.productos add constraint productos_escalas_validas
  check (public.pm_escalas_validas(escalas, minimo_mayor, precio_mayor));

-- Precio por unidad según cuántas unidades del producto lleva el cliente (sumando tallas y colores)
create or replace function public.pm_precio(p_menor numeric, p_mayor numeric, p_minimo int, p_escalas jsonb, p_unidades int)
returns numeric
language sql immutable set search_path = public as $$
  select case
    when p_unidades < p_minimo then p_menor
    else coalesce((
      select (e->>'precio')::numeric from jsonb_array_elements(coalesce(p_escalas, '[]'::jsonb)) e
      where (e->>'desde')::int <= p_unidades
      order by (e->>'desde')::int desc limit 1), p_mayor)
  end
$$;

-- Registrar pedido: igual que en la fase 7, pero el precio por mayor usa las escalas.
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
    precio := public.pm_precio(p.precio_menor, p.precio_mayor, p.minimo_mayor, p.escalas, (v_por_producto->>p.id::text)::int);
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

select 'ok' as fase13,
  public.pm_precio(18, 12, 12, '[{"desde": 50, "precio": 10}, {"desde": 100, "precio": 9}]', 11) as precio_11,
  public.pm_precio(18, 12, 12, '[{"desde": 50, "precio": 10}, {"desde": 100, "precio": 9}]', 12) as precio_12,
  public.pm_precio(18, 12, 12, '[{"desde": 50, "precio": 10}, {"desde": 100, "precio": 9}]', 50) as precio_50,
  public.pm_precio(18, 12, 12, '[{"desde": 50, "precio": 10}, {"desde": 100, "precio": 9}]', 250) as precio_250,
  public.pm_escalas_validas('[{"desde": 50, "precio": 13}]', 12, 12) as sube_precio_valido,
  public.pm_escalas_validas('[{"desde": 10, "precio": 10}]', 12, 12) as menos_unidades_valido;
