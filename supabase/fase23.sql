-- PedidoMayor · Fase 23: varias sucursales por tienda
-- Se puede correr más de una vez. Necesita la fase 22.
-- Cada tienda física puede tener hasta 10 ubicaciones. La primera se copia también en
-- tiendas.direccion / referencia / ubicacion_lat / ubicacion_lng (para lo que ya las usa).

create table if not exists public.sucursales (
  id         uuid primary key default gen_random_uuid(),
  tienda_id  uuid not null references public.tiendas (id) on delete cascade,
  nombre     text check (nombre is null or char_length(nombre) <= 60),
  direccion  text not null check (char_length(direccion) between 5 and 120),
  referencia text check (referencia is null or char_length(referencia) <= 120),
  lat        numeric(9, 6),
  lng        numeric(9, 6),
  orden      int not null default 0,
  creado     timestamptz not null default now(),
  check ((lat is null and lng is null) or (lat between -18.6 and 0.2 and lng between -81.5 and -68.5))
);
create index if not exists sucursales_tienda on public.sucursales (tienda_id, orden);

alter table public.sucursales enable row level security;
revoke all on public.sucursales from anon, authenticated;
grant select on public.sucursales to anon, authenticated;   -- son públicas, como la tienda
drop policy if exists "sucursales: todos las ven" on public.sucursales;
create policy "sucursales: todos las ven" on public.sucursales for select to anon, authenticated using (true);
-- Los cambios solo con guardar_sucursales() (dueño)

-- Reemplaza todas las sucursales de mi tienda. p = [{"nombre","direccion","referencia","lat","lng"}, ...]
create or replace function public.guardar_sucursales(p jsonb)
returns void
language plpgsql security definer set search_path = public as $$
declare v_tienda uuid; v_primera jsonb;
begin
  select id into v_tienda from public.tiendas where dueno = auth.uid();
  if v_tienda is null then raise exception 'solo el dueño'; end if;
  if jsonb_typeof(p) <> 'array' then raise exception 'datos inválidos'; end if;
  if jsonb_array_length(p) > 10 then raise exception 'máximo 10 sucursales'; end if;

  delete from public.sucursales where tienda_id = v_tienda;
  insert into public.sucursales (tienda_id, nombre, direccion, referencia, lat, lng, orden)
  select v_tienda,
    nullif(trim(s->>'nombre'), ''),
    trim(s->>'direccion'),
    nullif(trim(s->>'referencia'), ''),
    (s->>'lat')::numeric, (s->>'lng')::numeric,
    o::int - 1
  from jsonb_array_elements(p) with ordinality as x(s, o);

  v_primera := p->0;
  update public.tiendas set
    direccion = case when v_primera is null then null else trim(v_primera->>'direccion') end,
    referencia = nullif(trim(v_primera->>'referencia'), ''),
    ubicacion_lat = (v_primera->>'lat')::numeric,
    ubicacion_lng = (v_primera->>'lng')::numeric
  where id = v_tienda;
end $$;
revoke all on function public.guardar_sucursales(jsonb) from public, anon;
grant execute on function public.guardar_sucursales(jsonb) to authenticated;

-- Las tiendas físicas que ya tenían dirección pasan a su primera sucursal
insert into public.sucursales (tienda_id, direccion, referencia, lat, lng)
select t.id, t.direccion, t.referencia, t.ubicacion_lat, t.ubicacion_lng
from public.tiendas t
where t.tipo_local = 'fisica' and char_length(coalesce(trim(t.direccion), '')) between 5 and 120
  and not exists (select 1 from public.sucursales s where s.tienda_id = t.id);

select 'ok' as fase23,
  (select count(*) from public.sucursales) as sucursales,
  (select count(*) from pg_proc where proname = 'guardar_sucursales') as funciones;
