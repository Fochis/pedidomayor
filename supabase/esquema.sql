-- PedidoMayor · Fase 2
-- Pega todo este archivo en Supabase → SQL Editor → New query → Run.

-- ============ TIENDAS ============
create table if not exists public.tiendas (
  id          uuid primary key default gen_random_uuid(),
  dueno       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  slug        text not null unique check (slug ~ '^[a-z0-9-]{3,40}$'),
  nombre      text not null check (char_length(nombre) between 2 and 60),
  descripcion text not null default 'Catálogo mayorista · envíos a todo el Perú',
  whatsapp    text not null check (whatsapp ~ '^51[0-9]{9}$'),
  pagos       text[] not null default array['Yape', 'Plin'],
  agencias    text[] not null default array['Shalom', 'Olva Courier', 'Marvisur', 'Cruz del Sur Cargo', 'Otra agencia'],
  creado      timestamptz not null default now()
);
create unique index if not exists tiendas_un_dueno on public.tiendas (dueno);

-- ============ PRODUCTOS ============
create table if not exists public.productos (
  id            uuid primary key default gen_random_uuid(),
  tienda_id     uuid not null references public.tiendas (id) on delete cascade,
  nombre        text not null check (char_length(nombre) between 2 and 80),
  categoria     text not null default 'General',
  precio_menor  numeric(10,2) not null check (precio_menor > 0),
  precio_mayor  numeric(10,2) not null check (precio_mayor > 0),
  minimo_mayor  int not null default 12 check (minimo_mayor >= 2),
  foto_url      text,
  activo        boolean not null default true,
  creado        timestamptz not null default now()
);
create index if not exists productos_tienda on public.productos (tienda_id);

-- ============ PERMISOS DE LA API ============
-- (por si el proyecto se creó sin "Conceder acceso a la API automáticamente")
grant usage on schema public to anon, authenticated;
grant select on public.tiendas, public.productos to anon, authenticated;
grant insert, update on public.tiendas to authenticated;
grant insert, update, delete on public.productos to authenticated;

-- ============ SEGURIDAD (Row Level Security) ============
-- Cualquiera puede VER catálogos; solo el dueño puede CAMBIAR su tienda y sus productos.
alter table public.tiendas   enable row level security;
alter table public.productos enable row level security;

drop policy if exists "tiendas: ver" on public.tiendas;
create policy "tiendas: ver" on public.tiendas for select using (true);

drop policy if exists "tiendas: crear la mia" on public.tiendas;
create policy "tiendas: crear la mia" on public.tiendas for insert to authenticated with check (dueno = auth.uid());

drop policy if exists "tiendas: editar la mia" on public.tiendas;
create policy "tiendas: editar la mia" on public.tiendas for update to authenticated using (dueno = auth.uid()) with check (dueno = auth.uid());

drop policy if exists "productos: ver" on public.productos;
create policy "productos: ver" on public.productos for select using (
  activo or exists (select 1 from public.tiendas t where t.id = tienda_id and t.dueno = auth.uid())
);

drop policy if exists "productos: manejar los mios" on public.productos;
create policy "productos: manejar los mios" on public.productos for all to authenticated
  using (exists (select 1 from public.tiendas t where t.id = tienda_id and t.dueno = auth.uid()))
  with check (exists (select 1 from public.tiendas t where t.id = tienda_id and t.dueno = auth.uid()));

-- ============ FOTOS DE PRODUCTOS ============
-- Carpeta pública "fotos"; cada dueño solo sube a su propia subcarpeta (su id de usuario).
insert into storage.buckets (id, name, public)
values ('fotos', 'fotos', true)
on conflict (id) do nothing;

drop policy if exists "fotos: subir las mias" on storage.objects;
create policy "fotos: subir las mias" on storage.objects for insert to authenticated
  with check (bucket_id = 'fotos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "fotos: borrar las mias" on storage.objects;
create policy "fotos: borrar las mias" on storage.objects for delete to authenticated
  using (bucket_id = 'fotos' and (storage.foldername(name))[1] = auth.uid()::text);
