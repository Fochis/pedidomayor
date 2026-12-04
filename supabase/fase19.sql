-- PedidoMayor · Fase 19: eliminar mi cuenta (derecho de cancelación, ARCO)
-- Se puede correr más de una vez. Necesita las fases 9, 17 y 18.
-- Pasos que sigue la app (Perfil → Eliminar mi cuenta):
--   1) archivos_de_mi_cuenta(): lista de fotos y comprobantes a borrar
--   2) la app los borra con la API de Storage (Supabase no deja borrarlos con SQL)
--   3) eliminar_mi_cuenta(): borra el usuario; en cascada se van su tienda, productos,
--      pedidos, ayudantes, invitaciones y su perfil.
-- Un ayudante que elimina su cuenta NO borra la tienda ni sus fotos (son de la tienda).

-- El dueño puede borrar los comprobantes de los pedidos de su tienda
drop policy if exists "comprobantes: borrar los de mi tienda" on storage.objects;
create policy "comprobantes: borrar los de mi tienda" on storage.objects for delete to authenticated
  using (bucket_id = 'comprobantes' and exists (
    select 1 from public.pedidos p join public.tiendas t on t.id = p.tienda_id
    where p.id::text = split_part(name, '/', 1) and t.dueno = auth.uid()));

-- 1) Archivos que se borran junto con la cuenta
create or replace function public.archivos_de_mi_cuenta()
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_yo uuid := auth.uid(); v_tienda uuid;
begin
  if v_yo is null then raise exception 'sin sesión'; end if;
  select id into v_tienda from public.tiendas where dueno = v_yo;
  if v_tienda is null then
    return jsonb_build_object('fotos', '[]'::jsonb, 'comprobantes', '[]'::jsonb);
  end if;
  return jsonb_build_object(
    -- fotos subidas por el dueño o por sus ayudantes (todas son de la tienda)
    'fotos', coalesce((select jsonb_agg(o.name) from storage.objects o
      where o.bucket_id = 'fotos' and (storage.foldername(o.name))[1] in (
        select v_yo::text union select m.usuario::text from public.miembros m where m.tienda_id = v_tienda)), '[]'::jsonb),
    'comprobantes', coalesce((select jsonb_agg(o.name) from storage.objects o
      where o.bucket_id = 'comprobantes' and split_part(o.name, '/', 1) in (
        select p.id::text from public.pedidos p where p.tienda_id = v_tienda)), '[]'::jsonb)
  );
end $$;
revoke all on function public.archivos_de_mi_cuenta() from public, anon;
grant execute on function public.archivos_de_mi_cuenta() to authenticated;

-- 3) Borra la cuenta de quien la pide (nunca la de otra persona)
create or replace function public.eliminar_mi_cuenta()
returns void
language plpgsql security definer set search_path = public as $$
declare v_yo uuid := auth.uid();
begin
  if v_yo is null then raise exception 'sin sesión'; end if;
  delete from public.pedidos_limite where tienda_id in (select id from public.tiendas where dueno = v_yo);
  update public.errores set usuario = null where usuario = v_yo;
  delete from auth.users where id = v_yo;   -- en cascada: tienda, productos, variantes, pedidos, ayudantes, invitaciones, perfil
end $$;
revoke all on function public.eliminar_mi_cuenta() from public, anon;
grant execute on function public.eliminar_mi_cuenta() to authenticated;

select 'ok' as fase19,
  (select count(*) from pg_proc where proname in ('archivos_de_mi_cuenta', 'eliminar_mi_cuenta')) as funciones,
  (select count(*) from pg_policies where policyname = 'comprobantes: borrar los de mi tienda') as politica;
