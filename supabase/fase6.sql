-- PedidoMayor · Fase 6: freno a pedidos falsos o masivos
-- Se puede correr más de una vez.

-- Registro mínimo para contar pedidos recientes (sin guardar la IP: solo una huella irreversible).
create table if not exists public.pedidos_limite (
  id        bigserial primary key,
  tienda_id uuid not null,
  celular   text not null,
  ip_huella text not null,
  creado    timestamptz not null default now()
);
create index if not exists pedidos_limite_creado on public.pedidos_limite (creado);
alter table public.pedidos_limite enable row level security;
revoke all on public.pedidos_limite from anon, authenticated;   -- nadie lo lee desde la app
revoke all on sequence public.pedidos_limite_id_seq from anon, authenticated;

create or replace function public.registrar_pedido(p_slug text, p_codigo text, p_items jsonb, p_cliente jsonb)
returns text
language plpgsql security definer set search_path = public as $$
declare
  t public.tiendas;
  p public.productos;
  it jsonb;
  cant int;
  precio numeric;
  v_items jsonb := '[]'::jsonb;
  v_total numeric := 0;
  v_ahorro numeric := 0;
  v_unid int := 0;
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

  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 or jsonb_array_length(p_items) > 100 then
    raise exception 'pedido vacío';
  end if;

  for it in select * from jsonb_array_elements(p_items) loop
    cant := least(greatest(coalesce((it->>'cantidad')::int, 0), 0), 100000);
    if cant = 0 then continue; end if;
    select * into p from public.productos where id = (it->>'producto_id')::uuid and tienda_id = t.id and activo;
    if not found then continue; end if;
    if p.stock is not null then cant := least(cant, p.stock); end if;   -- no más de lo disponible
    if cant = 0 then continue; end if;
    precio := case when cant >= p.minimo_mayor then p.precio_mayor else p.precio_menor end;
    v_items := v_items || jsonb_build_object(
      'producto_id', p.id, 'nombre', p.nombre, 'cantidad', cant,
      'precio', precio, 'por_mayor', cant >= p.minimo_mayor, 'subtotal', cant * precio);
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
