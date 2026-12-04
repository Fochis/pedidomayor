-- PedidoMayor · Fase 4b: datos privados del dueño (no se publican con la tienda)
create table if not exists public.perfiles (
  usuario     uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  nombre      text check (nombre is null or char_length(nombre) <= 80),
  actualizado timestamptz not null default now()
);
alter table public.perfiles enable row level security;
revoke all on public.perfiles from anon, authenticated;
grant select, insert, update on public.perfiles to authenticated;
drop policy if exists "perfiles: solo el dueño" on public.perfiles;
create policy "perfiles: solo el dueño" on public.perfiles for all to authenticated
  using (usuario = auth.uid()) with check (usuario = auth.uid());

-- La tabla tiendas es pública (el catálogo la lee): el nombre del dueño no va ahí.
alter table public.tiendas drop column if exists dueno_nombre;
