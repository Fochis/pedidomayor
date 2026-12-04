-- PedidoMayor · Fase 20: el panel encuentra la invitación pendiente por el correo de la cuenta
-- Se puede correr más de una vez. Necesita la fase 17.
-- Antes solo se recordaba en el navegador donde se abrió el enlace; si la persona entraba
-- desde otro equipo o después de recuperar su contraseña, veía "Creemos tu tienda".

create or replace function public.mi_invitacion()
returns table (codigo text, tienda text)
language sql stable security definer set search_path = public as $$
  select i.codigo, t.nombre
  from public.invitaciones i
  join public.tiendas t on t.id = i.tienda_id
  join auth.users u on u.id = auth.uid()
  where lower(i.correo) = lower(u.email)
    and u.email_confirmed_at is not null
    and i.expira > now()
    and not exists (select 1 from public.tiendas where dueno = u.id)
    and not exists (select 1 from public.miembros where usuario = u.id)
  order by i.creado desc
  limit 1
$$;
revoke all on function public.mi_invitacion() from public, anon;
grant execute on function public.mi_invitacion() to authenticated;

select 'ok' as fase20, (select count(*) from pg_proc where proname = 'mi_invitacion') as funciones;
