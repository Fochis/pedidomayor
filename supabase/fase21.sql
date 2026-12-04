-- PedidoMayor · Fase 21: datos del ayudante para el dueño (nombre, DNI, correo y celular)
-- Se puede correr más de una vez. Necesita las fases 4b y 17.
-- El ayudante llena su DNI y celular en "Mi cuenta" (tabla privada perfiles).
-- Solo el dueño de la tienda donde ayuda puede verlos, y solo mientras sea de su equipo.

alter table public.perfiles add column if not exists dni text;
alter table public.perfiles add column if not exists celular text;
alter table public.perfiles drop constraint if exists perfiles_dni_valido;
alter table public.perfiles add constraint perfiles_dni_valido check (dni is null or dni ~ '^\d{8}$');
alter table public.perfiles drop constraint if exists perfiles_celular_valido;
alter table public.perfiles add constraint perfiles_celular_valido check (celular is null or celular ~ '^9\d{8}$');

-- Equipo del dueño con los datos de cada ayudante
create or replace function public.mi_equipo()
returns table (usuario uuid, correo text, creado timestamptz, nombre text, dni text, celular text)
language sql stable security definer set search_path = public as $$
  select m.usuario, m.correo, m.creado, p.nombre, p.dni, p.celular
  from public.miembros m
  join public.tiendas t on t.id = m.tienda_id
  left join public.perfiles p on p.usuario = m.usuario
  where t.dueno = auth.uid()
  order by m.creado
$$;
revoke all on function public.mi_equipo() from public, anon;
grant execute on function public.mi_equipo() to authenticated;

select 'ok' as fase21,
  (select count(*) from information_schema.columns where table_name = 'perfiles' and column_name in ('dni', 'celular')) as columnas,
  (select count(*) from pg_proc where proname = 'mi_equipo') as funciones;
