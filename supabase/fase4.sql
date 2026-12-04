-- PedidoMayor · Fase 4: perfil del negocio, stock y pedidos guardados
-- Pegar en Supabase → SQL Editor → Run (se puede correr más de una vez).

-- ============ PERFIL DEL NEGOCIO ============
alter table public.tiendas add column if not exists dueno_nombre text check (dueno_nombre is null or char_length(dueno_nombre) <= 80);
alter table public.tiendas add column if not exists ciudad      text check (ciudad is null or char_length(ciudad) <= 40);
alter table public.tiendas add column if not exists direccion   text check (direccion is null or char_length(direccion) <= 120);
alter table public.tiendas add column if not exists horario     text check (horario is null or char_length(horario) <= 80);
alter table public.tiendas add column if not exists ruc         text check (ruc is null or ruc ~ '^(10|15|17|20)[0-9]{9}$');
alter table public.tiendas add column if not exists logo_url    text;

-- ============ STOCK ============
-- stock vacío (null) = el negocio no controla stock de ese producto
alter table public.productos add column if not exists stock        int check (stock is null or stock >= 0);
alter table public.productos add column if not exists stock_minimo int not null default 6 check (stock_minimo >= 0);

-- ============ PEDIDOS ============
create table if not exists public.pedidos (
  id               uuid primary key default gen_random_uuid(),
  codigo           text not null check (codigo ~ '^[A-Z0-9]{6,10}$'),
  tienda_id        uuid not null references public.tiendas (id) on delete cascade,
  cliente_nombre   text not null,
  cliente_celular  text not null,
  ciudad           text not null,
  agencia          text not null,
  pago             text not null,
  items            jsonb not null,
  unidades         int not null check (unidades > 0),
  total            numeric(12,2) not null check (total >= 0),
  ahorro           numeric(12,2) not null default 0,
  estado           text not null default 'nuevo' check (estado in ('nuevo', 'pagado', 'enviado', 'entregado', 'cancelado')),
  stock_descontado boolean not null default false,
  creado           timestamptz not null default now(),
  actualizado      timestamptz not null default now(),
  unique (tienda_id, codigo)
);
create index if not exists pedidos_tienda_fecha on public.pedidos (tienda_id, creado desc);

alter table public.pedidos enable row level security;
revoke all on public.pedidos from anon, authenticated;
grant select on public.pedidos to authenticated;
grant update (estado) on public.pedidos to authenticated;  -- el dueño solo cambia el estado

drop policy if exists "pedidos: ver los mios" on public.pedidos;
create policy "pedidos: ver los mios" on public.pedidos for select to authenticated
  using (exists (select 1 from public.tiendas t where t.id = tienda_id and t.dueno = auth.uid()));

drop policy if exists "pedidos: cambiar estado de los mios" on public.pedidos;
create policy "pedidos: cambiar estado de los mios" on public.pedidos for update to authenticated
  using (exists (select 1 from public.tiendas t where t.id = tienda_id and t.dueno = auth.uid()))
  with check (exists (select 1 from public.tiendas t where t.id = tienda_id and t.dueno = auth.uid()));

-- Registrar un pedido desde el catálogo. Los precios se calculan aquí (no se confía en el navegador).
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
begin
  select * into t from public.tiendas where slug = p_slug;
  if not found then raise exception 'tienda no existe'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 or jsonb_array_length(p_items) > 100 then
    raise exception 'pedido vacío';
  end if;

  for it in select * from jsonb_array_elements(p_items) loop
    cant := least(greatest(coalesce((it->>'cantidad')::int, 0), 0), 100000);
    if cant = 0 then continue; end if;
    select * into p from public.productos where id = (it->>'producto_id')::uuid and tienda_id = t.id and activo;
    if not found then continue; end if;
    precio := case when cant >= p.minimo_mayor then p.precio_mayor else p.precio_menor end;
    v_items := v_items || jsonb_build_object(
      'producto_id', p.id, 'nombre', p.nombre, 'cantidad', cant,
      'precio', precio, 'por_mayor', cant >= p.minimo_mayor, 'subtotal', cant * precio);
    v_total := v_total + cant * precio;
    v_ahorro := v_ahorro + cant * (p.precio_menor - precio);
    v_unid := v_unid + cant;
  end loop;
  if v_unid = 0 then raise exception 'pedido vacío'; end if;

  insert into public.pedidos (codigo, tienda_id, cliente_nombre, cliente_celular, ciudad, agencia, pago, items, unidades, total, ahorro)
  values (upper(p_codigo), t.id,
          left(coalesce(p_cliente->>'nombre', ''), 80), left(coalesce(p_cliente->>'celular', ''), 15),
          left(coalesce(p_cliente->>'ciudad', ''), 40), left(coalesce(p_cliente->>'agencia', ''), 40),
          left(coalesce(p_cliente->>'pago', ''), 30),
          v_items, v_unid, v_total, v_ahorro)
  on conflict (tienda_id, codigo) do nothing;
  return upper(p_codigo);
end $$;
revoke all on function public.registrar_pedido(text, text, jsonb, jsonb) from public;
grant execute on function public.registrar_pedido(text, text, jsonb, jsonb) to anon, authenticated;

-- Descontar stock cuando el pedido se paga, y devolverlo si se cancela.
create or replace function public.pedidos_ajustar_stock()
returns trigger
language plpgsql security definer set search_path = public as $$
declare it jsonb;
begin
  new.actualizado := now();
  if new.estado in ('pagado', 'enviado', 'entregado') and not old.stock_descontado then
    for it in select * from jsonb_array_elements(new.items) loop
      update public.productos set stock = greatest(stock - (it->>'cantidad')::int, 0)
      where id = (it->>'producto_id')::uuid and stock is not null;
    end loop;
    new.stock_descontado := true;
  elsif new.estado in ('nuevo', 'cancelado') and old.stock_descontado then
    for it in select * from jsonb_array_elements(new.items) loop
      update public.productos set stock = stock + (it->>'cantidad')::int
      where id = (it->>'producto_id')::uuid and stock is not null;
    end loop;
    new.stock_descontado := false;
  end if;
  return new;
end $$;

drop trigger if exists pedidos_stock on public.pedidos;
create trigger pedidos_stock before update of estado on public.pedidos
  for each row execute function public.pedidos_ajustar_stock();
