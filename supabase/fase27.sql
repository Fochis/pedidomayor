-- PedidoMayor · Fase 27: el administrador es una cuenta aparte
-- Se puede correr más de una vez. Necesita las fases 1 a 26.
-- Regla: una cuenta de administrador NO tiene tienda ni es ayudante, y una cuenta con tienda
-- o que es ayudante NO puede ser administrador. Así los datos de una tienda (de ejemplo o real)
-- nunca se mezclan con los permisos de administración.
--
-- Para agregar un administrador (la cuenta ya debe existir y tener el correo confirmado):
--   insert into public.admins (usuario) select id from auth.users where email = 'CORREO' on conflict do nothing;

-- 1. Quitar el rol a cualquier cuenta que tenga tienda o sea ayudante
delete from public.admins
where usuario in (select dueno from public.tiendas union select usuario from public.miembros);

-- 2. No se puede hacer administrador a una cuenta con tienda o que es ayudante
create or replace function public.admins_cuenta_aparte()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.tiendas where dueno = new.usuario)
     or exists (select 1 from public.miembros where usuario = new.usuario) then
    raise exception 'el administrador debe ser una cuenta aparte, sin tienda ni equipo';
  end if;
  return new;
end $$;
revoke all on function public.admins_cuenta_aparte() from public, anon, authenticated;
drop trigger if exists admins_cuenta_aparte on public.admins;
create trigger admins_cuenta_aparte before insert or update on public.admins
  for each row execute function public.admins_cuenta_aparte();

-- 3. Un administrador no puede crear tienda ni entrar al equipo de una tienda
create or replace function public.pm_no_admin()
returns trigger language plpgsql security definer set search_path = public as $$
declare v uuid;
begin
  if tg_table_name = 'tiendas' then v := new.dueno; else v := new.usuario; end if;
  if exists (select 1 from public.admins where usuario = v) then
    raise exception 'una cuenta de administrador no puede tener tienda ni ser ayudante';
  end if;
  return new;
end $$;
revoke all on function public.pm_no_admin() from public, anon, authenticated;
drop trigger if exists tiendas_no_admin on public.tiendas;
create trigger tiendas_no_admin before insert or update of dueno on public.tiendas
  for each row execute function public.pm_no_admin();
drop trigger if exists miembros_no_admin on public.miembros;
create trigger miembros_no_admin before insert or update of usuario on public.miembros
  for each row execute function public.pm_no_admin();

select 'ok' as fase27,
  (select count(*) from public.admins) as administradores,
  (select count(*) from public.admins a where exists (select 1 from public.tiendas where dueno = a.usuario)
     or exists (select 1 from public.miembros where usuario = a.usuario)) as admins_mezclados,
  (select count(*) from pg_trigger where tgname in ('admins_cuenta_aparte', 'tiendas_no_admin', 'miembros_no_admin')) as reglas;
