-- PedidoMayor · Pruebas de la base de datos
-- Se pueden correr cuando quieras (en el SQL Editor o con psql): NO guardan nada.
-- Todo pasa dentro de una transacción que termina con un error a propósito, así se deshace.
-- Resultado: "PRUEBAS OK (N)" o "PRUEBAS FALLARON" con la lista de lo que falló.
-- Usa la tienda de prueba "textil" y, para el equipo, un usuario sin tienda (si existe).
-- Crea pedidos de prueba con el aviso por correo apagado (no se envían correos). Necesita las fases 13 a 34.

do $$
declare
  t uuid; o uuid; tp int; h uuid; x uuid; a uuid; he text; cod text; m int; n int; b boolean; hc boolean; e text;
  ok int := 0; fallas text := '';
  esc jsonb := '[{"desde":100,"precio":10},{"desde":50,"precio":11}]';
begin
  select id, dueno into t, o from public.tiendas where slug = 'textil';
  if t is null then raise exception 'PRUEBAS FALLARON: no existe la tienda textil'; end if;
  select u.id, u.email, u.email_confirmed_at is not null into h, he, hc from auth.users u
    where not exists (select 1 from public.tiendas where dueno = u.id)
      and not exists (select 1 from public.miembros where usuario = u.id)
      and not exists (select 1 from public.admins where usuario = u.id) limit 1;
  select id into x from auth.users where id <> o and id is distinct from h limit 1;
  select count(*) into m from public.productos where tienda_id = t and activo;
  select count(*) into tp from public.pedidos where tienda_id = t;

  -- ===== Precios (fase 13) =====
  if public.pm_precio(18, 12, 12, esc, 11) = 18 then ok := ok + 1; else fallas := fallas || E'\n- precio por menor'; end if;
  if public.pm_precio(18, 12, 12, esc, 12) = 12 then ok := ok + 1; else fallas := fallas || E'\n- precio por mayor'; end if;
  if public.pm_precio(18, 12, 12, esc, 50) = 11 then ok := ok + 1; else fallas := fallas || E'\n- escala 50'; end if;
  if public.pm_precio(18, 12, 12, esc, 250) = 10 then ok := ok + 1; else fallas := fallas || E'\n- escala 100'; end if;
  if not public.pm_escalas_validas('[{"desde":50,"precio":13}]', 12, 12) then ok := ok + 1; else fallas := fallas || E'\n- escala más cara aceptada'; end if;
  if not public.pm_escalas_validas('[{"desde":10,"precio":11}]', 12, 12) then ok := ok + 1; else fallas := fallas || E'\n- escala con menos unidades aceptada'; end if;

  -- ===== Planes (fase 15) y equipo (fase 17) =====
  if public.pm_limite_productos('gratis') = 30 and public.pm_limite_productos('pro') = 2000 then ok := ok + 1; else fallas := fallas || E'\n- límites de productos'; end if;
  if public.pm_limite_miembros('gratis') = 1 and public.pm_limite_miembros('pro') = 5 then ok := ok + 1; else fallas := fallas || E'\n- límites de ayudantes'; end if;

  -- ===== Visitante (anon) =====
  perform set_config('request.jwt.claims', '', true);
  execute 'set local role anon';
  select count(*) into n from public.productos where tienda_id = t;
  if n = m then ok := ok + 1; else fallas := fallas || E'\n- visitante ve ' || n || ' productos (debía ' || m || ')'; end if;
  begin select count(*) into n from public.pedidos; exception when others then n := 0; end;
  if n = 0 then ok := ok + 1; else fallas := fallas || E'\n- visitante ve pedidos'; end if;
  begin select count(*) into n from public.perfiles; e := 'leyó'; exception when others then e := 'bloqueado'; end;
  if e = 'bloqueado' or n = 0 then ok := ok + 1; else fallas := fallas || E'\n- visitante ve perfiles'; end if;
  begin select count(*) into n from public.admins; e := 'leyó'; exception when others then e := 'bloqueado'; end;
  if e = 'bloqueado' then ok := ok + 1; else fallas := fallas || E'\n- visitante lee admins'; end if;
  begin perform public.admin_tiendas(); e := 'pasó'; exception when others then e := 'bloqueado'; end;
  if e = 'bloqueado' then ok := ok + 1; else fallas := fallas || E'\n- visitante usa admin_tiendas'; end if;
  begin update public.tiendas set nombre = nombre where id = t; get diagnostics n = row_count; e := n::text; exception when others then e := '0'; end;
  if e = '0' then ok := ok + 1; else fallas := fallas || E'\n- visitante edita tienda'; end if;
  -- Registro de errores (fase 18): el visitante puede reportar pero no leer
  perform public.registrar_error('navegador', 'PRUEBA ana@gmail.com 987654321', '/prueba?x=1', null, null);
  begin select count(*) into n from public.errores; e := 'leyó'; exception when others then e := 'bloqueado'; end;
  if e = 'bloqueado' then ok := ok + 1; else fallas := fallas || E'
- visitante lee errores'; end if;
  begin perform public.admin_errores(); e := 'pasó'; exception when others then e := 'bloqueado'; end;
  if e = 'bloqueado' then ok := ok + 1; else fallas := fallas || E'
- visitante usa admin_errores'; end if;
  execute 'reset role';
  if exists (select 1 from public.errores where mensaje = 'PRUEBA [correo] [número]' and ruta = '/prueba') then ok := ok + 1;
  else fallas := fallas || E'
- error no guardado o sin limpiar datos'; end if;

  -- ===== Dueño =====
  perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  begin update public.tiendas set plan = 'gratis' where id = t; e := 'pasó'; exception when others then e := sqlerrm; end;
  if e like '%solo el administrador%' then ok := ok + 1; else fallas := fallas || E'\n- dueño cambia su plan: ' || e; end if;
  begin update public.tiendas set pausada = true where id = t; e := 'pasó'; exception when others then e := sqlerrm; end;
  if e like '%solo el administrador%' then ok := ok + 1; else fallas := fallas || E'\n- dueño pausa su tienda: ' || e; end if;
  update public.tiendas set nombre = nombre where id = t; get diagnostics n = row_count;
  if n = 1 then ok := ok + 1; else fallas := fallas || E'\n- dueño no puede editar su tienda'; end if;
  execute 'reset role';

  -- ===== Equipo (fase 17) =====
  if h is null then
    raise notice 'Sin usuario libre: se omiten las pruebas de equipo';
  else
    -- otro usuario (sin tienda) no es admin ni ve pedidos ajenos
    perform set_config('request.jwt.claims', json_build_object('sub', h, 'role', 'authenticated')::text, true);
    execute 'set local role authenticated';
    if not public.pm_es_admin() then ok := ok + 1; else fallas := fallas || E'\n- usuario común es admin'; end if;
    select count(*) into n from public.pedidos where tienda_id = t;
    if n = 0 then ok := ok + 1; else fallas := fallas || E'\n- usuario ajeno ve pedidos'; end if;
    execute 'reset role';

    perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated')::text, true);
    execute 'set local role authenticated';
    cod := public.crear_invitacion(he);
    if char_length(cod) = 64 then ok := ok + 1; else fallas := fallas || E'\n- código de invitación'; end if;
    execute 'reset role';

    perform set_config('request.jwt.claims', '', true);
    execute 'set local role anon';
    select vigente into b from public.ver_invitacion(cod);
    if b then ok := ok + 1; else fallas := fallas || E'\n- invitación no vigente'; end if;
    begin perform public.aceptar_invitacion(cod); e := 'pasó'; exception when others then e := 'bloqueado'; end;
    if e = 'bloqueado' then ok := ok + 1; else fallas := fallas || E'\n- visitante acepta invitación'; end if;
    execute 'reset role';

    if x is not null then
      perform set_config('request.jwt.claims', json_build_object('sub', x, 'role', 'authenticated')::text, true);
      execute 'set local role authenticated';
      begin perform public.aceptar_invitacion(cod); e := 'pasó'; exception when others then e := sqlerrm; end;
      if e = 'otro correo' then ok := ok + 1; else fallas := fallas || E'\n- otra persona acepta: ' || e; end if;
      execute 'reset role';
    end if;

    perform set_config('request.jwt.claims', json_build_object('sub', h, 'role', 'authenticated')::text, true);
    execute 'set local role authenticated';
    -- el panel encuentra la invitación solo si el correo ya está confirmado
    if (select codigo from public.mi_invitacion()) is not distinct from
       (case when hc then cod end) then ok := ok + 1; else fallas := fallas || E'
- el panel no encuentra la invitación'; end if;
    perform public.aceptar_invitacion(cod);
    select count(*) into n from public.pedidos where tienda_id = t;
    if n = tp then ok := ok + 1; else fallas := fallas || E'\n- ayudante no ve pedidos'; end if;
    update public.productos set nombre = nombre where id = (select id from public.productos where tienda_id = t limit 1); get diagnostics n = row_count;
    if n = 1 then ok := ok + 1; else fallas := fallas || E'\n- ayudante no edita productos'; end if;
    update public.tiendas set nombre = nombre where id = t; get diagnostics n = row_count;
    if n = 0 then ok := ok + 1; else fallas := fallas || E'\n- ayudante edita la tienda'; end if;
    begin insert into public.tiendas (dueno, slug, nombre) values (h, 'prueba-zz', 'x'); e := 'pasó'; exception when others then e := 'bloqueado'; end;
    if e = 'bloqueado' then ok := ok + 1; else fallas := fallas || E'\n- ayudante crea otra tienda'; end if;
    begin perform public.crear_invitacion('a@b.co'); e := 'pasó'; exception when others then e := sqlerrm; end;
    if e like 'solo el due%' then ok := ok + 1; else fallas := fallas || E'\n- ayudante invita: ' || e; end if;
    if public.pm_mismo_equipo(o::text) then ok := ok + 1; else fallas := fallas || E'\n- mismo equipo'; end if;
    execute 'reset role';

    -- Datos del ayudante (fase 21): los guarda él, los ve solo su dueño
    perform set_config('request.jwt.claims', json_build_object('sub', h, 'role', 'authenticated')::text, true);
    execute 'set local role authenticated';
    insert into public.perfiles (usuario, nombre, dni, celular) values (h, 'Ayudante Prueba', '12345678', '987654321')
      on conflict (usuario) do update set nombre = excluded.nombre, dni = excluded.dni, celular = excluded.celular;
    begin update public.perfiles set dni = '123' where usuario = h; e := 'pasó'; exception when others then e := 'bloqueado'; end;
    if e = 'bloqueado' then ok := ok + 1; else fallas := fallas || E'\n- DNI inválido aceptado'; end if;
    execute 'reset role';
    perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated')::text, true);
    execute 'set local role authenticated';
    if exists (select 1 from public.mi_equipo() where usuario = h and dni = '12345678' and celular = '987654321') then ok := ok + 1;
    else fallas := fallas || E'\n- el dueño no ve los datos del ayudante'; end if;
    execute 'reset role';
    if x is not null then
      perform set_config('request.jwt.claims', json_build_object('sub', x, 'role', 'authenticated')::text, true);
      execute 'set local role authenticated';
      if not exists (select 1 from public.mi_equipo() where usuario = h) then ok := ok + 1; else fallas := fallas || E'\n- otra persona ve los datos del ayudante'; end if;
      execute 'reset role';
    end if;

    perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated')::text, true);
    execute 'set local role authenticated';
    perform public.quitar_miembro(h);
    execute 'reset role';
    perform set_config('request.jwt.claims', json_build_object('sub', h, 'role', 'authenticated')::text, true);
    execute 'set local role authenticated';
    select count(*) into n from public.pedidos where tienda_id = t;
    if n = 0 then ok := ok + 1; else fallas := fallas || E'\n- ayudante quitado sigue viendo pedidos'; end if;
    execute 'reset role';
  end if;

  -- ===== Administrador aparte (fase 27) =====
  if not exists (select 1 from public.admins a where exists (select 1 from public.tiendas where dueno = a.usuario)
     or exists (select 1 from public.miembros where usuario = a.usuario)) then ok := ok + 1;
  else fallas := fallas || E'\n- hay un administrador con tienda o equipo'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  if not public.pm_es_admin() then ok := ok + 1; else fallas := fallas || E'\n- el dueño de la tienda de ejemplo es administrador'; end if;
  execute 'reset role';
  begin insert into public.admins (usuario) values (o); e := 'pasó'; exception when others then e := 'bloqueado'; end;
  if e = 'bloqueado' then ok := ok + 1; else fallas := fallas || E'\n- una cuenta con tienda se volvió administrador'; end if;
  if h is null then ok := ok + 2;
  else
    insert into public.admins (usuario) values (h) on conflict do nothing;
    perform set_config('request.jwt.claims', json_build_object('sub', h, 'role', 'authenticated')::text, true);
    execute 'set local role authenticated';
    begin insert into public.tiendas (nombre, slug, whatsapp) values ('x', 'prueba-admin-zz', '51987654321'); e := 'pasó'; exception when others then e := sqlerrm; end;
    if e like '%administrador%' then ok := ok + 1; else fallas := fallas || E'\n- el administrador crea una tienda: ' || e; end if;
    execute 'reset role';
    begin insert into public.miembros (tienda_id, usuario) values (t, h); e := 'pasó'; exception when others then e := sqlerrm; end;
    if e like '%administrador%' then ok := ok + 1; else fallas := fallas || E'\n- el administrador entra al equipo de una tienda: ' || e; end if;
    delete from public.admins where usuario = h;
  end if;

  -- ===== Herramientas del administrador (fase 28): cobros, historial, crecimiento =====
  perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  begin perform count(*) from public.cobros; e := 'leyó'; exception when others then e := 'bloqueado'; end;
  if e = 'bloqueado' then ok := ok + 1; else fallas := fallas || E'\n- un dueño lee los cobros'; end if;
  begin perform count(*) from public.historial_admin; e := 'leyó'; exception when others then e := 'bloqueado'; end;
  if e = 'bloqueado' then ok := ok + 1; else fallas := fallas || E'\n- un dueño lee el historial'; end if;
  begin perform public.admin_agregar_cobro(t, 10, 'Yape', (now() at time zone 'America/Lima')::date, null); e := 'pasó'; exception when others then e := 'bloqueado'; end;
  if e = 'bloqueado' then ok := ok + 1; else fallas := fallas || E'\n- un dueño anota cobros'; end if;
  execute 'reset role';
  select usuario into a from public.admins limit 1;
  if a is null then ok := ok + 3;
  else
    perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated', 'aal', 'aal2')::text, true);
    execute 'set local role authenticated';
    perform public.admin_agregar_cobro(t, 30, 'Yape', (now() at time zone 'America/Lima')::date, 'PRUEBA');
    begin perform public.admin_agregar_cobro(t, -5, 'Yape', (now() at time zone 'America/Lima')::date, null); e := 'pasó'; exception when others then e := 'bloqueado'; end;
    if e = 'bloqueado' and exists (select 1 from public.admin_cobros() where nota = 'PRUEBA' and monto = 30) then ok := ok + 1;
    else fallas := fallas || E'\n- cobros del administrador'; end if;
    perform public.admin_cambiar_plan(t, 'pro', now() + interval '1 month');
    if exists (select 1 from public.admin_historial() where accion = 'anotó cobro') and exists (select 1 from public.admin_historial() where accion = 'cambió plan') then ok := ok + 1;
    else fallas := fallas || E'\n- el historial no anota las acciones'; end if;
    if (select count(*) from public.admin_crecimiento(12)) = 12 then ok := ok + 1; else fallas := fallas || E'\n- crecimiento por semana'; end if;
    execute 'reset role';
  end if;

  -- ===== Sucursales (fase 23) =====
  perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  perform public.guardar_sucursales('[{"nombre":"Principal","direccion":"Jr. Prueba 123","lat":-15.49,"lng":-70.13},{"direccion":"Av. Prueba 456, puesto 2"}]'::jsonb);
  begin perform public.guardar_sucursales('[{"direccion":"x"}]'::jsonb); e := 'pasó'; exception when others then e := 'bloqueado'; end;
  if e = 'bloqueado' then ok := ok + 1; else fallas := fallas || E'\n- sucursal sin dirección aceptada'; end if;
  begin insert into public.sucursales (tienda_id, direccion) values (t, 'Calle colada 1'); e := 'pasó'; exception when others then e := 'bloqueado'; end;
  if e = 'bloqueado' then ok := ok + 1; else fallas := fallas || E'\n- se insertan sucursales sin la función'; end if;
  execute 'reset role';
  if (select count(*) from public.sucursales where tienda_id = t) = 2
     and (select direccion from public.tiendas where id = t) = 'Jr. Prueba 123' then ok := ok + 1;
  else fallas := fallas || E'\n- las sucursales no se guardaron bien'; end if;
  perform set_config('request.jwt.claims', '', true);
  execute 'set local role anon';
  begin perform public.guardar_sucursales('[]'::jsonb); e := 'pasó'; exception when others then e := 'bloqueado'; end;
  if e = 'bloqueado' then ok := ok + 1; else fallas := fallas || E'\n- visitante cambia sucursales'; end if;
  if (select count(*) from public.sucursales where tienda_id = t) = 2 then ok := ok + 1; else fallas := fallas || E'\n- el catálogo no ve las sucursales'; end if;
  execute 'reset role';

  -- ===== Seguridad (fase 25): validación y límites =====
  perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  begin update public.tiendas set logo_url = 'https://malo.com/x.png' where id = t; e := 'pasó'; exception when others then e := 'bloqueado'; end;
  if e = 'bloqueado' then ok := ok + 1; else fallas := fallas || E'\n- logo de otra página aceptado'; end if;
  begin update public.tiendas set pagos = array['Bitcoin'] where id = t; e := 'pasó'; exception when others then e := 'bloqueado'; end;
  if e = 'bloqueado' then ok := ok + 1; else fallas := fallas || E'\n- forma de pago inventada aceptada'; end if;
  begin update public.productos set categoria = repeat('x', 41) where tienda_id = t; e := 'pasó'; exception when others then e := 'bloqueado'; end;
  if e = 'bloqueado' then ok := ok + 1; else fallas := fallas || E'\n- categoría muy larga aceptada'; end if;
  begin perform public.pm_exigir_limite('prueba', 1, 60); e := 'pasó'; exception when others then e := 'bloqueado'; end;
  if e = 'bloqueado' then ok := ok + 1; else fallas := fallas || E'\n- usuario llama a pm_exigir_limite'; end if;
  begin select count(*) into n from public.limites; e := 'leyó'; exception when others then e := 'bloqueado'; end;
  if e = 'bloqueado' then ok := ok + 1; else fallas := fallas || E'\n- usuario lee los límites'; end if;
  begin perform public.limite_api('otra'); e := 'pasó'; exception when others then e := 'bloqueado'; end;
  if e = 'bloqueado' then ok := ok + 1; else fallas := fallas || E'\n- límite con acción inventada'; end if;
  execute 'reset role';
  perform public.pm_exigir_limite('prueba', 2, 60, false);
  perform public.pm_exigir_limite('prueba', 2, 60, false);
  begin perform public.pm_exigir_limite('prueba', 2, 60, false); e := 'pasó'; exception when others then e := 'bloqueado'; end;
  if e = 'bloqueado' then ok := ok + 1; else fallas := fallas || E'\n- el límite por usuario no corta'; end if;
  perform set_config('request.jwt.claims', '', true);
  execute 'set local role anon';
  begin perform public.limite_api('ubicacion'); e := 'pasó'; exception when others then e := 'bloqueado'; end;
  if e = 'bloqueado' then ok := ok + 1; else fallas := fallas || E'\n- visitante usa limite_api'; end if;
  execute 'reset role';
  if (select file_size_limit from storage.buckets where id = 'fotos') <= 2097152
     and (select allowed_mime_types from storage.buckets where id = 'fotos') <@ array['image/jpeg','image/png','image/webp'] then ok := ok + 1;
  else fallas := fallas || E'\n- fotos acepta cualquier archivo'; end if;

  -- ===== Auditoría (fase 26): datos internos de tiendas, límites de pago =====
  perform set_config('request.jwt.claims', '', true);
  execute 'set local role anon';
  begin perform dueno from public.tiendas where id = t; e := 'leyó'; exception when others then e := 'bloqueado'; end;
  if e = 'bloqueado' then ok := ok + 1; else fallas := fallas || E'\n- visitante ve el dueño de la tienda'; end if;
  begin perform pausada_motivo, plan from public.tiendas where id = t; e := 'leyó'; exception when others then e := 'bloqueado'; end;
  if e = 'bloqueado' then ok := ok + 1; else fallas := fallas || E'\n- visitante ve plan o motivo de pausa'; end if;
  begin select count(*) into n from public.tiendas where slug = 'textil' and nombre is not null; e := n::text; exception when others then e := 'bloqueado'; end;
  if e = '1' then ok := ok + 1; else fallas := fallas || E'\n- el catálogo ya no ve los datos públicos: ' || e; end if;
  begin perform public.mi_tienda(); e := 'pasó'; exception when others then e := 'bloqueado'; end;
  if e = 'bloqueado' then ok := ok + 1; else fallas := fallas || E'\n- visitante usa mi_tienda'; end if;
  execute 'reset role';
  if x is not null and not exists (select 1 from public.tiendas where dueno = x) and not exists (select 1 from public.miembros where usuario = x and tienda_id = t) then
    perform set_config('request.jwt.claims', json_build_object('sub', x, 'role', 'authenticated')::text, true);
    execute 'set local role authenticated';
    begin perform plan_solicitado from public.tiendas where id = t; e := 'leyó'; exception when others then e := 'bloqueado'; end;
    if e = 'bloqueado' then ok := ok + 1; else fallas := fallas || E'\n- otra cuenta ve datos internos de la tienda'; end if;
    execute 'reset role';
  else ok := ok + 1;
  end if;
  perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  if public.mi_tienda()->>'rol' = 'dueno' and (public.mi_tienda()->'tienda'->>'id')::uuid = t
     and public.mi_tienda()->'tienda' ? 'plan' then ok := ok + 1; else fallas := fallas || E'\n- mi_tienda no da la tienda del dueño'; end if;
  update public.tiendas set nombre = nombre where id = t; get diagnostics n = row_count;
  if n = 1 then ok := ok + 1; else fallas := fallas || E'\n- el dueño ya no puede editar su tienda'; end if;
  execute 'reset role';
  insert into public.limites (accion, clave) select 'pago:fallo', 't:textil' from generate_series(1, 100);
  perform set_config('request.jwt.claims', '', true);
  execute 'set local role anon';
  begin perform public.pedido_para_pago('textil', 'ZZZZZZ'); e := 'pasó'; exception when others then e := 'bloqueado'; end;
  if e = 'bloqueado' then ok := ok + 1; else fallas := fallas || E'\n- ver pedido sin límite de intentos'; end if;
  execute 'reset role';
  if not has_table_privilege('authenticated', 'public.tiendas', 'truncate')
     and not has_table_privilege('anon', 'public.productos', 'trigger')
     and position('pm_exigir_limite' in pg_get_functiondef('public.registrar_comprobante'::regproc)) > 0 then ok := ok + 1;
  else fallas := fallas || E'\n- permisos sobrantes o comprobante sin límite'; end if;

  -- ===== Prueba de seguridad (fase 29) =====
  if not has_function_privilege('anon', 'public.pm_plan_de(uuid)', 'execute')
     and not has_function_privilege('authenticated', 'public.pm_plan_de(uuid)', 'execute')
     and not has_table_privilege('authenticated', 'public.tiendas', 'delete')
     and (to_regprocedure('public.rls_auto_enable()') is null or not has_function_privilege('anon', 'public.rls_auto_enable()', 'execute'))
  then ok := ok + 1; else fallas := fallas || E'\n- plan de tiendas o borrar tiendas abierto'; end if;
  declare g uuid := gen_random_uuid(); begin
    perform set_config('request.jwt.claims', json_build_object('sub', g, 'role', 'authenticated')::text, true);
    execute 'set local role authenticated';
    if public.pm_mi_plan(t) = 'gratis' and not public.pm_puede_subir_foto(g::text || '/a.jpg') then ok := ok + 1;
    else fallas := fallas || E'\n- cuenta sin tienda ve el plan o sube fotos'; end if;
    execute 'reset role';
  end;
  perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  if public.pm_puede_subir_foto(o::text || '/' || replace(gen_random_uuid()::text, '-', '') || '.jpg')
     and not public.pm_puede_subir_foto(o::text || '/a.svg')
     and not public.pm_puede_subir_foto(gen_random_uuid()::text || '/a.jpg') then ok := ok + 1;
  else fallas := fallas || E'\n- reglas para subir fotos'; end if;
  begin update public.tiendas set slug = 'fotos' where id = t; e := 'pasó'; exception when others then e := 'bloqueado'; end;
  if e = 'bloqueado' then ok := ok + 1; else fallas := fallas || E'\n- link de tienda reservado aceptado'; end if;
  begin
    insert into public.productos (tienda_id, nombre, categoria, precio_menor, precio_mayor, minimo_mayor) values (t, 'Prueba fase 29', 'Prueba', 10, 8, 3);
    e := 'pasó'; exception when others then e := sqlerrm; end;
  if e = 'pasó' then ok := ok + 1; else fallas := fallas || E'\n- dueño no puede crear producto: ' || e; end if;
  execute 'reset role';

  -- ===== Verificación en dos pasos (fase 30) =====
  -- El dueño de prueba "activa" un factor: con solo la contraseña (aal1) la base no lo reconoce
  insert into auth.mfa_factors (id, user_id, friendly_name, factor_type, status, created_at, updated_at, secret)
    values (gen_random_uuid(), o, 'prueba fase 30', 'totp', 'verified', now(), now(), 'PRUEBA');
  perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  execute 'set local role authenticated';
  if public.pm_uid() is null and not public.pm_aal_ok() and public.mi_tienda() is null then ok := ok + 1;
  else fallas := fallas || E'\n- sin código igual entra al panel'; end if;
  update public.tiendas set nombre = nombre where id = t;
  get diagnostics n = row_count;
  if n = 0 then ok := ok + 1; else fallas := fallas || E'\n- sin código edita la tienda'; end if;
  begin perform public.crear_invitacion('nadie@example.com'); e := 'pasó'; exception when others then e := 'bloqueado'; end;
  if e = 'bloqueado' then ok := ok + 1; else fallas := fallas || E'\n- sin código invita ayudantes'; end if;
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  execute 'set local role authenticated';
  if public.pm_uid() = o and public.pm_aal_ok() and public.mi_tienda() is not null then ok := ok + 1;
  else fallas := fallas || E'\n- con código no entra al panel'; end if;
  -- Fotos: el equipo puede "ver" sus archivos (sin esto Supabase no deja borrarlos)
  select count(*) into n from storage.objects where bucket_id = 'fotos' and (storage.foldername(name))[1] = o::text;
  execute 'reset role';
  select count(*) into m from storage.objects where bucket_id = 'fotos' and (storage.foldername(name))[1] = o::text;
  if n = m then ok := ok + 1; else fallas := fallas || E'\n- el dueño ve ' || n || ' de sus ' || m || ' fotos'; end if;
  delete from auth.mfa_factors where user_id = o and friendly_name = 'prueba fase 30';
  declare g uuid := gen_random_uuid(); begin
    perform set_config('request.jwt.claims', json_build_object('sub', g, 'role', 'authenticated', 'aal', 'aal2')::text, true);
    execute 'set local role authenticated';
    select count(*) into n from storage.objects where bucket_id = 'fotos';
    if n = 0 then ok := ok + 1; else fallas := fallas || E'\n- otra cuenta ve ' || n || ' fotos ajenas'; end if;
    execute 'reset role';
  end;
  -- Administrador: sin código no es administrador
  if a is null then ok := ok + 1;
  else
    perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated', 'aal', 'aal1')::text, true);
    execute 'set local role authenticated';
    begin perform count(*) from public.admin_cobros(); e := 'pasó'; exception when others then e := 'bloqueado'; end;
    if not public.pm_es_admin() and public.pm_estado_admin() in ('sin_mfa', 'verificar') and e = 'bloqueado' then ok := ok + 1;
    else fallas := fallas || E'\n- administrador sin código entra'; end if;
    execute 'reset role';
  end if;
  perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  if public.pm_estado_admin() = 'no' then ok := ok + 1; else fallas := fallas || E'\n- un dueño figura como administrador'; end if;
  execute 'reset role';

  -- ===== Stock apartado al pedir (fase 31) =====
  -- Pedidos de prueba con el aviso por correo apagado (todo se deshace al final)
  declare pa uuid; pv uuid; va uuid; cli jsonb; s int; sv int; b31 boolean; it jsonb;
  begin
    update public.tiendas set avisar_pedidos = false where id = t;
    insert into public.productos (tienda_id, nombre, categoria, precio_menor, precio_mayor, minimo_mayor, stock)
      values (t, 'Prueba fase 31', 'Prueba', 10, 8, 3, 5) returning id into pa;
    insert into public.productos (tienda_id, nombre, categoria, precio_menor, precio_mayor, minimo_mayor)
      values (t, 'Prueba fase 31 tallas', 'Prueba', 10, 8, 3) returning id into pv;
    insert into public.variantes (producto_id, talla, stock) values (pv, 'M', 3) returning id into va;
    select jsonb_build_object('nombre', 'Cliente Prueba', 'ciudad', 'Lima',
             'agencia', coalesce(agencias[1], 'Otra agencia'), 'pago', coalesce(pagos[1], 'Yape'))
      into cli from public.tiendas where id = t;

    perform set_config('request.jwt.claims', '', true);
    execute 'set local role anon';
    perform public.registrar_pedido('textil', 'PRUEBA31A', jsonb_build_array(jsonb_build_object('producto_id', pa, 'cantidad', 4)), cli || '{"celular":"999999301"}');
    execute 'reset role';
    select stock into s from public.productos where id = pa;
    select stock_descontado into b31 from public.pedidos where tienda_id = t and codigo = 'PRUEBA31A';
    if s = 1 and b31 then ok := ok + 1; else fallas := fallas || E'\n- el pedido no apartó el stock (quedan ' || coalesce(s::text, '?') || ')'; end if;

    execute 'set local role anon';
    perform public.registrar_pedido('textil', 'prueba31a', jsonb_build_array(jsonb_build_object('producto_id', pa, 'cantidad', 4)), cli || '{"celular":"999999301"}');
    perform public.registrar_pedido('textil', 'PRUEBA31B', jsonb_build_array(jsonb_build_object('producto_id', pa, 'cantidad', 4)), cli || '{"celular":"999999302"}');
    begin
      perform public.registrar_pedido('textil', 'PRUEBA31C', jsonb_build_array(jsonb_build_object('producto_id', pa, 'cantidad', 4)), cli || '{"celular":"999999303"}');
      e := 'pasó'; exception when others then e := sqlerrm; end;
    perform public.registrar_pedido('textil', 'PRUEBA31D', jsonb_build_array(jsonb_build_object('producto_id', pv, 'variante_id', va, 'cantidad', 2)), cli || '{"celular":"999999304"}');
    execute 'reset role';
    select stock into s from public.productos where id = pa;
    select items -> 0 into it from public.pedidos where tienda_id = t and codigo = 'PRUEBA31B';
    if s = 0 and (select count(*) from public.pedidos where tienda_id = t and codigo = 'PRUEBA31A') = 1 then ok := ok + 1;
    else fallas := fallas || E'\n- el mismo pedido enviado dos veces apartó dos veces'; end if;
    if (it->>'cantidad')::int = 1 and (it->>'pidio')::int = 4 then ok := ok + 1;
    else fallas := fallas || E'\n- el segundo cliente recibió más de lo que quedaba: ' || coalesce(it::text, 'sin pedido'); end if;
    if e like '%pedido vacío%' and not exists (select 1 from public.pedidos where tienda_id = t and codigo = 'PRUEBA31C') then ok := ok + 1;
    else fallas := fallas || E'\n- sin stock igual se guardó el pedido: ' || e; end if;
    select stock into sv from public.variantes where id = va;
    select stock into s from public.productos where id = pv;
    if sv = 1 and s = 1 then ok := ok + 1; else fallas := fallas || E'\n- la talla no apartó su stock'; end if;

    -- La tienda cancela, marca pagado y reabre
    perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated', 'aal', 'aal2')::text, true);
    execute 'set local role authenticated';
    update public.pedidos set estado = 'cancelado' where tienda_id = t and codigo = 'PRUEBA31A';
    update public.pedidos set estado = 'pagado' where tienda_id = t and codigo = 'PRUEBA31B';
    execute 'reset role';
    select stock into s from public.productos where id = pa;
    if s = 4 then ok := ok + 1; else fallas := fallas || E'\n- cancelar/pagar movió mal el stock (quedan ' || coalesce(s::text, '?') || ', debían 4)'; end if;
    execute 'set local role authenticated';
    update public.pedidos set estado = 'nuevo' where tienda_id = t and codigo = 'PRUEBA31A';
    execute 'reset role';
    select stock into s from public.productos where id = pa;
    if s = 0 then ok := ok + 1; else fallas := fallas || E'\n- reabrir no volvió a apartar (quedan ' || coalesce(s::text, '?') || ')'; end if;
    execute 'set local role authenticated';
    update public.pedidos set estado = 'cancelado' where tienda_id = t and codigo = 'PRUEBA31A';
    execute 'reset role';
    update public.productos set stock = 2 where id = pa;
    execute 'set local role authenticated';
    begin update public.pedidos set estado = 'nuevo' where tienda_id = t and codigo = 'PRUEBA31A'; e := 'pasó'; exception when others then e := sqlerrm; end;
    execute 'reset role';
    select stock into s from public.productos where id = pa;
    if e like 'sin stock para reabrir%' and s = 2 then ok := ok + 1; else fallas := fallas || E'\n- reabrió sin stock suficiente: ' || e; end if;
    -- El visitante no puede cambiar el estado ni el stock apartado
    perform set_config('request.jwt.claims', '', true);
    execute 'set local role anon';
    begin update public.pedidos set stock_descontado = false where tienda_id = t; get diagnostics s = row_count; e := s::text; exception when others then e := '0'; end;
    execute 'reset role';
    if e = '0' then ok := ok + 1; else fallas := fallas || E'\n- visitante cambia pedidos'; end if;
  end;

  -- ===== Pedidos sin pagar se cancelan solos (fase 32) =====
  declare pa uuid; cli jsonb; s int;
  begin
    update public.tiendas set avisar_pedidos = false, cancelar_sin_pago_dias = 7 where id = t;
    insert into public.productos (tienda_id, nombre, categoria, precio_menor, precio_mayor, minimo_mayor, stock)
      values (t, 'Prueba fase 32', 'Prueba', 10, 8, 3, 10) returning id into pa;
    select jsonb_build_object('nombre', 'Cliente Prueba', 'ciudad', 'Lima',
             'agencia', coalesce(agencias[1], 'Otra agencia'), 'pago', coalesce(pagos[1], 'Yape'))
      into cli from public.tiendas where id = t;
    perform set_config('request.jwt.claims', '', true);
    execute 'set local role anon';
    perform public.registrar_pedido('textil', 'PRUEBA32E', jsonb_build_array(jsonb_build_object('producto_id', pa, 'cantidad', 4)), cli || '{"celular":"999999321"}');
    perform public.registrar_pedido('textil', 'PRUEBA32G', jsonb_build_array(jsonb_build_object('producto_id', pa, 'cantidad', 2)), cli || '{"celular":"999999322"}');
    execute 'reset role';
    update public.pedidos set creado = now() - interval '4 days' where tienda_id = t and codigo in ('PRUEBA32E', 'PRUEBA32G');
    update public.pedidos set comprobante = 'prueba/comprobante.jpg', comprobante_subido = now() where tienda_id = t and codigo = 'PRUEBA32G';

    perform public.pm_cancelar_sin_pago();   -- 4 días y la tienda espera 7: no se cancela
    if (select estado from public.pedidos where tienda_id = t and codigo = 'PRUEBA32E') = 'nuevo' then ok := ok + 1;
    else fallas := fallas || E'\n- se canceló antes de los días elegidos'; end if;
    update public.tiendas set cancelar_sin_pago_dias = 3 where id = t;
    perform public.pm_cancelar_sin_pago();
    select stock into s from public.productos where id = pa;
    if (select estado = 'cancelado' and cancelado_solo from public.pedidos where tienda_id = t and codigo = 'PRUEBA32E') and s = 8 then ok := ok + 1;
    else fallas := fallas || E'\n- el pedido sin pagar no se canceló solo o no devolvió el stock (quedan ' || coalesce(s::text, '?') || ', debían 8)'; end if;
    if (select estado from public.pedidos where tienda_id = t and codigo = 'PRUEBA32G') = 'nuevo' then ok := ok + 1;
    else fallas := fallas || E'\n- se canceló solo un pedido con comprobante'; end if;

    -- La tienda reabre: se quita la marca. Elige "nunca": no se cancela
    perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated', 'aal', 'aal2')::text, true);
    execute 'set local role authenticated';
    update public.pedidos set estado = 'nuevo' where tienda_id = t and codigo = 'PRUEBA32E';
    update public.tiendas set cancelar_sin_pago_dias = null where id = t;
    begin update public.tiendas set cancelar_sin_pago_dias = 0 where id = t; e := 'pasó'; exception when others then e := 'bloqueado'; end;
    execute 'reset role';
    if (select estado = 'nuevo' and not cancelado_solo from public.pedidos where tienda_id = t and codigo = 'PRUEBA32E') then ok := ok + 1;
    else fallas := fallas || E'\n- reabrir no quitó la marca de cancelado solo'; end if;
    if e = 'bloqueado' then ok := ok + 1; else fallas := fallas || E'\n- se aceptaron 0 días'; end if;
    perform public.pm_cancelar_sin_pago();
    if (select estado from public.pedidos where tienda_id = t and codigo = 'PRUEBA32E') = 'nuevo' then ok := ok + 1;
    else fallas := fallas || E'\n- con "nunca" igual se canceló'; end if;

    -- Nadie puede llamar la tarea desde la app ni poner la marca a mano
    execute 'set local role authenticated';
    begin perform public.pm_cancelar_sin_pago(); e := 'pasó'; exception when others then e := 'bloqueado'; end;
    begin update public.pedidos set cancelado_solo = true where tienda_id = t; e := e || 'pasó'; exception when others then e := e || 'bloqueado'; end;
    execute 'reset role';
    perform set_config('request.jwt.claims', '', true);
    execute 'set local role anon';
    begin perform public.pm_cancelar_sin_pago(); e := e || 'pasó'; exception when others then e := e || 'bloqueado'; end;
    execute 'reset role';
    if e = 'bloqueadobloqueadobloqueado' then ok := ok + 1; else fallas := fallas || E'\n- la tarea o la marca se pueden usar desde la app: ' || e; end if;
    if exists (select 1 from cron.job where jobname = 'pedidomayor-cancelar-sin-pago' and active) then ok := ok + 1;
    else fallas := fallas || E'\n- la tarea de cada hora no está programada'; end if;
  end;

  -- ===== Historial de movimientos de stock (fase 33) =====
  declare pa uuid; pv uuid; va uuid; cli jsonb; s int; r text;
  begin
    update public.tiendas set avisar_pedidos = false where id = t;
    insert into public.productos (tienda_id, nombre, categoria, precio_menor, precio_mayor, minimo_mayor, stock)
      values (t, 'Prueba fase 33', 'Prueba', 10, 8, 3, 10) returning id into pa;
    insert into public.productos (tienda_id, nombre, categoria, precio_menor, precio_mayor, minimo_mayor)
      values (t, 'Prueba fase 33 tallas', 'Prueba', 10, 8, 3) returning id into pv;
    insert into public.variantes (producto_id, talla, stock) values (pv, 'M', 5) returning id into va;
    select jsonb_build_object('nombre', 'Cliente Prueba', 'ciudad', 'Lima',
             'agencia', coalesce(agencias[1], 'Otra agencia'), 'pago', coalesce(pagos[1], 'Yape'))
      into cli from public.tiendas where id = t;

    -- Ajuste a mano del dueño, pedido, cancelación y ajuste de una talla
    perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated', 'aal', 'aal2')::text, true);
    execute 'set local role authenticated';
    update public.productos set stock = 12 where id = pa;
    execute 'reset role';
    perform set_config('request.jwt.claims', '', true);
    execute 'set local role anon';
    perform public.registrar_pedido('textil', 'PRUEBA33A', jsonb_build_array(
      jsonb_build_object('producto_id', pa, 'cantidad', 3),
      jsonb_build_object('producto_id', pv, 'variante_id', va, 'cantidad', 2)), cli || '{"celular":"999999331"}');
    execute 'reset role';
    perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated', 'aal', 'aal2')::text, true);
    execute 'set local role authenticated';
    update public.pedidos set estado = 'cancelado' where tienda_id = t and codigo = 'PRUEBA33A';
    update public.variantes set stock = 9 where id = va;
    select string_agg(concat_ws(':', coalesce(variante, '-'), motivo, cambio, coalesce(pedido, '-'), (usuario = o)::text), ' ' order by id) into r
      from public.stock_movimientos where producto_id in (pa, pv);
    begin insert into public.stock_movimientos (tienda_id, producto, cambio, motivo) values (t, 'x', 1, 'ajuste'); e := 'pasó'; exception when others then e := 'bloqueado'; end;
    begin delete from public.stock_movimientos where tienda_id = t; get diagnostics s = row_count; e := e || s::text; exception when others then e := e || 'bloqueado'; end;
    execute 'reset role';
    if r = '-:ajuste:2:-:true -:pedido:-3:PRUEBA33A M:pedido:-2:PRUEBA33A -:cancelado:3:PRUEBA33A:true M:cancelado:2:PRUEBA33A:true M:ajuste:4:-:true' then ok := ok + 1;
    else fallas := fallas || E'\n- historial de stock incompleto: ' || coalesce(r, 'vacío'); end if;
    if e in ('bloqueado0', 'bloqueadobloqueado') then ok := ok + 1; else fallas := fallas || E'\n- el dueño escribe o borra el historial: ' || e; end if;

    -- Solo lo ve el equipo de la tienda
    perform set_config('request.jwt.claims', '', true);
    execute 'set local role anon';
    begin select count(*) into s from public.stock_movimientos; e := s::text; exception when others then e := '0'; end;
    execute 'reset role';
    if e = '0' then ok := ok + 1; else fallas := fallas || E'\n- visitante ve el historial de stock'; end if;
    declare g uuid := gen_random_uuid(); begin
      perform set_config('request.jwt.claims', json_build_object('sub', g, 'role', 'authenticated', 'aal', 'aal2')::text, true);
      execute 'set local role authenticated';
      select count(*) into s from public.stock_movimientos;
      execute 'reset role';
      if s = 0 then ok := ok + 1; else fallas := fallas || E'\n- otra cuenta ve el historial de stock'; end if;
    end;
    if exists (select 1 from cron.job where jobname = 'pedidomayor-limpiar-movimientos' and active) then ok := ok + 1;
    else fallas := fallas || E'\n- la limpieza del historial no está programada'; end if;
  end;

  -- ===== El cliente sigue su pedido (fase 34) =====
  declare pa uuid; cli jsonb; r jsonb;
  begin
    update public.tiendas set avisar_pedidos = false where id = t;
    delete from public.limites where accion = 'pago:fallo' and clave = 't:textil';   -- la prueba de la fase 26 llenó el freno
    insert into public.productos (tienda_id, nombre, categoria, precio_menor, precio_mayor, minimo_mayor, stock)
      values (t, 'Prueba fase 34', 'Prueba', 10, 8, 3, 10) returning id into pa;
    select jsonb_build_object('nombre', 'Cliente Seguimiento', 'ciudad', 'Lima',
             'agencia', coalesce(agencias[1], 'Otra agencia'), 'pago', coalesce(pagos[1], 'Yape'))
      into cli from public.tiendas where id = t;
    perform set_config('request.jwt.claims', '', true);
    execute 'set local role anon';
    perform public.registrar_pedido('textil', 'PRUEBA34A', jsonb_build_array(jsonb_build_object('producto_id', pa, 'cantidad', 4)), cli || '{"celular":"999999341"}');
    execute 'reset role';
    perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated', 'aal', 'aal2')::text, true);
    execute 'set local role authenticated';
    update public.pedidos set estado = 'enviado', guia = 'G-3434', guia_clave = '7788' where tienda_id = t and codigo = 'PRUEBA34A';
    execute 'reset role';
    perform set_config('request.jwt.claims', '', true);
    execute 'set local role anon';
    r := public.seguimiento_pedido('textil', 'prueba34a');
    execute 'reset role';
    if r->>'estado' = 'enviado' and r->>'guia' = 'G-3434' and jsonb_array_length(r->'items') = 1
       and (r->'items'->0->>'cantidad')::int = 4 then ok := ok + 1;
    else fallas := fallas || E'\n- el seguimiento no muestra el pedido: ' || coalesce(r::text, 'nada'); end if;
    if position('7788' in r::text) = 0 and position('999999341' in r::text) = 0 and position('Seguimiento' in r::text) = 0 then ok := ok + 1;
    else fallas := fallas || E'\n- el seguimiento muestra datos privados'; end if;
    execute 'set local role anon';
    r := public.seguimiento_pedido('textil', 'NOEXISTE1');
    execute 'reset role';
    if r is null and exists (select 1 from public.limites where accion = 'pago:fallo' and clave = 't:textil') then ok := ok + 1;
    else fallas := fallas || E'\n- un código equivocado no cuenta para el freno'; end if;
  end;

  -- ===== Eliminar mi cuenta (fase 19) — al final, porque borra al dueño de prueba =====
  perform set_config('request.jwt.claims', '', true);
  execute 'set local role anon';
  begin perform public.eliminar_mi_cuenta(); e := 'pasó'; exception when others then e := 'bloqueado'; end;
  if e = 'bloqueado' then ok := ok + 1; else fallas := fallas || E'\n- visitante elimina cuentas'; end if;
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', o, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  if public.archivos_de_mi_cuenta() ? 'comprobantes' then ok := ok + 1; else fallas := fallas || E'\n- lista de archivos de la cuenta'; end if;
  perform public.eliminar_mi_cuenta();
  execute 'reset role';
  if not exists (select 1 from auth.users where id = o) and not exists (select 1 from public.tiendas where id = t)
     and not exists (select 1 from public.productos where tienda_id = t) and not exists (select 1 from public.pedidos where tienda_id = t)
     and not exists (select 1 from public.sucursales where tienda_id = t) then ok := ok + 1;
  else fallas := fallas || E'\n- la cuenta no se borró completa'; end if;
  if x is null or exists (select 1 from auth.users where id = x) then ok := ok + 1; else fallas := fallas || E'\n- se borró otra cuenta'; end if;

  if fallas <> '' then raise exception 'PRUEBAS FALLARON (% bien):%', ok, fallas; end if;
  raise exception 'PRUEBAS OK (%)', ok;
end $$;
