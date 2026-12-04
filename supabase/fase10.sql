-- PedidoMayor · Fase 10: número de envío de la agencia (guía / orden) y clave de recojo
-- Se puede correr más de una vez.

alter table public.pedidos add column if not exists guia text;
alter table public.pedidos add column if not exists guia_clave text;

alter table public.pedidos drop constraint if exists pedidos_guia_largo;
alter table public.pedidos add constraint pedidos_guia_largo
  check (guia is null or char_length(guia) between 1 and 40);
alter table public.pedidos drop constraint if exists pedidos_guia_clave_largo;
alter table public.pedidos add constraint pedidos_guia_clave_largo
  check (guia_clave is null or char_length(guia_clave) between 1 and 20);

-- El dueño puede escribir la guía y la clave de sus pedidos (la política de RLS ya limita a su tienda)
grant update (guia, guia_clave) on public.pedidos to authenticated;

select 'ok' as fase10,
       has_column_privilege('authenticated', 'public.pedidos', 'guia', 'update') as dueno_edita_guia,
       has_column_privilege('authenticated', 'public.pedidos', 'total', 'update') as dueno_edita_total,
       has_column_privilege('anon', 'public.pedidos', 'guia', 'update') as visitante_edita_guia;
