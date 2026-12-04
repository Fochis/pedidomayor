-- PedidoMayor · Fase 26: arreglos de la auditoría de seguridad
-- Se puede correr más de una vez. Necesita las fases 1 a 25.

-- ===== 1. Datos internos de las tiendas: ya no los ve cualquiera =====
-- Antes cualquiera (incluso sin cuenta) podía leer de cada tienda: quién es el dueño (su id),
-- el motivo de pausa, el plan y si pidió Pro. Ahora solo se pueden leer las columnas públicas
-- (las que muestra el catálogo). El dueño y sus ayudantes leen su tienda completa con mi_tienda().

-- ¿Soy el dueño de esta tienda? (para reglas de otras tablas que antes leían tiendas.dueno)
create or replace function public.pm_soy_dueno(p_tienda uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and exists (select 1 from public.tiendas where id = p_tienda and dueno = auth.uid())
$$;
revoke all on function public.pm_soy_dueno(uuid) from public, anon;
grant execute on function public.pm_soy_dueno(uuid) to authenticated;

alter policy "miembros: ver" on public.miembros
  using (usuario = auth.uid() or public.pm_soy_dueno(tienda_id));
alter policy "invitaciones: ver las de mi tienda" on public.invitaciones
  using (public.pm_soy_dueno(tienda_id));
alter policy "comprobantes: borrar los de mi tienda" on storage.objects
  using (bucket_id = 'comprobantes' and exists (
    select 1 from public.pedidos p
    where p.id::text = split_part(objects.name, '/', 1) and public.pm_soy_dueno(p.tienda_id)));

-- Mi tienda completa (dueño o ayudante) y mi rol
create or replace function public.mi_tienda()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(
    (select jsonb_build_object('rol', 'dueno', 'tienda', to_jsonb(t))
       from public.tiendas t where t.dueno = auth.uid() limit 1),
    (select jsonb_build_object('rol', 'ayudante', 'tienda', to_jsonb(t))
       from public.miembros m join public.tiendas t on t.id = m.tienda_id
      where m.usuario = auth.uid() limit 1))
  where auth.uid() is not null
$$;
revoke all on function public.mi_tienda() from public, anon;
grant execute on function public.mi_tienda() to authenticated;

-- Permiso de lectura solo en las columnas públicas
-- (OJO: una columna nueva en tiendas NO se podrá leer hasta agregarla aquí)
do $$
declare v_cols text;
begin
  select string_agg(quote_ident(column_name), ', ' order by ordinal_position) into v_cols
  from information_schema.columns
  where table_schema = 'public' and table_name = 'tiendas'
    and column_name not in ('dueno', 'avisar_pedidos', 'pausada_motivo', 'pausada_en', 'plan', 'plan_hasta', 'plan_solicitado');
  revoke select on public.tiendas from anon, authenticated;
  execute format('grant select (%s) on public.tiendas to anon, authenticated', v_cols);
end $$;

-- ===== 2. Ver un pedido para pagar: límite contra quien prueba códigos al azar =====
-- La página la llama desde el servidor (la IP sería la del servidor), así que se cuentan los
-- intentos FALLIDOS por tienda: con 100 códigos equivocados en una hora, se pausa una hora.
create or replace function public.pedido_para_pago(p_slug text, p_codigo text)
returns table(id uuid, codigo text, total numeric, unidades integer, estado text, pago text, tiene_comprobante boolean, puede_subir boolean)
language plpgsql volatile security definer set search_path = public as $$
#variable_conflict use_column
declare v_clave text := 't:' || left(coalesce(p_slug, ''), 60);
begin
  if (select count(*) from public.limites l
      where l.accion = 'pago:fallo' and l.clave = v_clave and l.creado > now() - interval '1 hour') >= 100 then
    raise exception 'demasiados intentos, espera un momento';
  end if;
  return query
    select p.id, p.codigo, p.total, p.unidades, p.estado, p.pago, p.comprobante is not null,
      p.estado = 'nuevo' and p.creado > now() - interval '7 days'
        and (select count(*) from storage.objects o where o.bucket_id = 'comprobantes' and o.name like p.id::text || '/%') < 3
    from public.pedidos p join public.tiendas t on t.id = p.tienda_id
    where t.slug = p_slug and p.codigo = upper(left(coalesce(p_codigo, ''), 10));
  if not found then
    insert into public.limites (accion, clave) values ('pago:fallo', v_clave);
  end if;
end $$;
revoke all on function public.pedido_para_pago(text, text) from public;
grant execute on function public.pedido_para_pago(text, text) to anon, authenticated;

-- ===== 3. Subir comprobante: máximo 20 por hora por conexión (IP real) =====
do $$
declare f regprocedure; def text; nuevo text;
begin
  for f in select p.oid::regprocedure from pg_proc p
           where p.pronamespace = 'public'::regnamespace and p.proname = 'registrar_comprobante'
             and p.prolang = (select oid from pg_language where lanname = 'plpgsql') and p.provolatile = 'v'
  loop
    def := pg_get_functiondef(f);
    if position('pm_exigir_limite' in def) = 0 then
      nuevo := regexp_replace(def, E'\\nbegin\\n',
        E'\nbegin\n  perform public.pm_exigir_limite(''comprobante'', 20, 3600, true);\n');
      if nuevo = def then raise notice 'no se pudo agregar límite a %', f; else execute nuevo; end if;
    end if;
  end loop;
end $$;

-- ===== 4. Limpieza que pedía el asesor de Supabase =====
-- Funciones sin search_path fijo
alter function public.pm_horario_valido(jsonb)      set search_path = public;
alter function public.pm_html(text)                 set search_path = public;
alter function public.pm_limite_miembros(text)      set search_path = public;
alter function public.pm_limite_productos(text)     set search_path = public;
alter function public.pm_limpiar_texto(text, integer) set search_path = public;

-- Permisos que la app nunca usa (vaciar tablas, crear disparadores, claves foráneas)
revoke truncate, trigger, references on all tables in schema public from anon, authenticated;

-- Funciones de disparador: nadie las llama directo
revoke execute on function public.pedidos_ajustar_stock() from public, anon, authenticated;
revoke execute on function public.variantes_sumar_stock() from public, anon, authenticated;

select 'ok' as fase26,
  has_column_privilege('anon', 'public.tiendas', 'dueno', 'select') as anon_ve_dueno,
  has_column_privilege('anon', 'public.tiendas', 'plan', 'select') as anon_ve_plan,
  has_column_privilege('anon', 'public.tiendas', 'slug', 'select') as anon_ve_slug,
  has_column_privilege('authenticated', 'public.tiendas', 'pausada_motivo', 'select') as usuario_ve_motivo,
  (select provolatile from pg_proc where proname = 'pedido_para_pago') as pago_volatil,
  (select count(*) from pg_proc where proname = 'registrar_comprobante' and pg_get_functiondef(oid) like '%pm_exigir_limite(%') as comprobante_con_limite,
  (select count(*) from pg_proc where pronamespace = 'public'::regnamespace
     and proname in ('pm_horario_valido','pm_html','pm_limite_miembros','pm_limite_productos','pm_limpiar_texto')
     and proconfig is null) as sin_search_path,
  has_table_privilege('authenticated', 'public.tiendas', 'truncate') as usuario_puede_truncate;
