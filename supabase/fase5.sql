-- PedidoMayor · Fase 5: colores del catálogo de cada negocio
-- Vacío (null) = se usan los colores de PedidoMayor.
alter table public.tiendas add column if not exists color_principal text check (color_principal is null or color_principal ~ '^#[0-9a-f]{6}$');
alter table public.tiendas add column if not exists color_acento    text check (color_acento    is null or color_acento    ~ '^#[0-9a-f]{6}$');
alter table public.tiendas add column if not exists color_fondo     text check (color_fondo     is null or color_fondo     ~ '^#[0-9a-f]{6}$');
alter table public.tiendas add column if not exists estilo_cabecera text not null default 'degradado' check (estilo_cabecera in ('solido', 'degradado'));
