-- PedidoMayor · Fase 22: horario por días y ubicación de la tienda
-- Se puede correr más de una vez. Necesita esquema.sql.
-- horario_semana: 7 elementos (lunes a domingo); cada uno es null (cerrado) o {"abre":"08:00","cierra":"18:00"}.
--   La columna "horario" (texto) se sigue llenando con el resumen, para lo que ya la usa.
-- tipo_local: 'virtual' (solo por WhatsApp, sin atención en persona) o 'fisica' (tienda o puesto que se puede visitar).
-- ubicacion_lat / ubicacion_lng: punto exacto en el mapa (solo tienda física). Son públicos: los ve el cliente.

alter table public.tiendas add column if not exists horario_semana jsonb;
alter table public.tiendas add column if not exists tipo_local text not null default 'virtual';
alter table public.tiendas add column if not exists referencia text;
alter table public.tiendas add column if not exists ubicacion_lat numeric(9, 6);
alter table public.tiendas add column if not exists ubicacion_lng numeric(9, 6);

-- Validación del horario: 7 días, horas HH:MM y cierre después de la apertura
create or replace function public.pm_horario_valido(h jsonb)
returns boolean
language sql immutable as $$
  select h is null or (
    jsonb_typeof(h) = 'array' and jsonb_array_length(h) = 7
    and not exists (
      select 1 from jsonb_array_elements(h) d
      where jsonb_typeof(d) <> 'null' and not (
        jsonb_typeof(d) = 'object'
        and coalesce(d->>'abre', '') ~ '^([01]\d|2[0-3]):[0-5]\d$'
        and coalesce(d->>'cierra', '') ~ '^([01]\d|2[0-3]):[0-5]\d$'
        and d->>'cierra' > d->>'abre')))
$$;

alter table public.tiendas drop constraint if exists tiendas_horario_semana_valido;
alter table public.tiendas add constraint tiendas_horario_semana_valido check (public.pm_horario_valido(horario_semana));
alter table public.tiendas drop constraint if exists tiendas_tipo_local_valido;
alter table public.tiendas add constraint tiendas_tipo_local_valido check (tipo_local in ('virtual', 'fisica'));
alter table public.tiendas drop constraint if exists tiendas_referencia_largo;
alter table public.tiendas add constraint tiendas_referencia_largo check (referencia is null or char_length(referencia) <= 120);
-- El punto tiene que estar en el Perú (más o menos) y venir completo
alter table public.tiendas drop constraint if exists tiendas_ubicacion_valida;
alter table public.tiendas add constraint tiendas_ubicacion_valida check (
  (ubicacion_lat is null and ubicacion_lng is null)
  or (ubicacion_lat between -18.6 and 0.2 and ubicacion_lng between -81.5 and -68.5));

-- Las tiendas que ya tenían dirección pasan a "física"
update public.tiendas set tipo_local = 'fisica' where tipo_local = 'virtual' and nullif(trim(direccion), '') is not null;

select 'ok' as fase22,
  (select count(*) from information_schema.columns where table_name = 'tiendas'
    and column_name in ('horario_semana', 'tipo_local', 'referencia', 'ubicacion_lat', 'ubicacion_lng')) as columnas,
  public.pm_horario_valido('[{"abre":"08:00","cierra":"22:00"},null,null,null,null,null,null]') as horario_ok,
  not public.pm_horario_valido('[{"abre":"10:00","cierra":"08:00"},null,null,null,null,null,null]') as horario_malo_rechazado;
