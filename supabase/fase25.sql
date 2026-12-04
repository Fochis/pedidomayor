-- PedidoMayor · Fase 25: seguridad — validación en la base, límites por usuario y por IP
-- Se puede correr más de una vez. Necesita las fases 1 a 24.

drop function if exists public.pm_tmp_cabeceras();

-- ===== 1. IP real del cliente =====
-- Supabase está detrás de Cloudflare: "cf-connecting-ip" la pone Cloudflare y el cliente no puede
-- falsificarla. "x-forwarded-for" SÍ se puede falsificar (el cliente manda la suya y queda primera),
-- por eso ya no se usa.
create or replace function public.pm_ip()
returns text language sql stable set search_path = public as $$
  select coalesce(nullif(trim(h->>'cf-connecting-ip'), ''), 'sin-ip')
  from (select coalesce(nullif(current_setting('request.headers', true), ''), '{}')::json as h) x
$$;
revoke all on function public.pm_ip() from public, anon, authenticated;

-- Huella de la IP (no se guarda la IP)
create or replace function public.pm_huella_ip()
returns text language sql stable set search_path = public as $$
  select encode(sha256(convert_to(public.pm_ip() || ':pedidomayor', 'UTF8')), 'hex')
$$;
revoke all on function public.pm_huella_ip() from public, anon, authenticated;

-- registrar_pedido: usar la IP real (antes se podía saltar el límite por conexión)
do $$
declare f regprocedure; def text; nuevo text;
begin
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = 'registrar_pedido' loop
    def := pg_get_functiondef(f);
    nuevo := replace(def,
      $x$split_part(coalesce(current_setting('request.headers', true)::json->>'x-forwarded-for', 'sin-ip'), ',', 1)$x$,
      $x$public.pm_ip()$x$);
    if nuevo <> def then execute nuevo; end if;
  end loop;
end $$;

-- ===== 2. Límites (rate limiting) por usuario y por IP =====
create table if not exists public.limites (
  id     bigint generated always as identity primary key,
  accion text not null,
  clave  text not null,            -- 'u:<usuario>' o 'ip:<huella>'
  creado timestamptz not null default now()
);
create index if not exists limites_busqueda on public.limites (accion, clave, creado);
alter table public.limites enable row level security;
revoke all on public.limites from anon, authenticated;   -- nadie lo lee desde la app

-- Corta con error si se pasó el límite; si no, cuenta el intento.
-- Cuenta por usuario (si hay sesión) y por IP (si p_por_ip o si no hay sesión).
create or replace function public.pm_exigir_limite(p_accion text, p_max int, p_segundos int, p_por_ip boolean default true)
returns void language plpgsql volatile security definer set search_path = public as $$
declare v_claves text[] := '{}'; k text;
begin
  if auth.uid() is not null then v_claves := v_claves || ('u:' || auth.uid()::text); end if;
  if p_por_ip or auth.uid() is null then v_claves := v_claves || ('ip:' || public.pm_huella_ip()); end if;
  foreach k in array v_claves loop
    if (select count(*) from public.limites
        where accion = p_accion and clave = k and creado > now() - make_interval(secs => p_segundos)) >= p_max then
      raise exception 'demasiados intentos, espera un momento';
    end if;
  end loop;
  foreach k in array v_claves loop
    insert into public.limites (accion, clave) values (p_accion, k);
  end loop;
  if random() < 0.02 then delete from public.limites where creado < now() - interval '2 days'; end if;
end $$;
revoke all on function public.pm_exigir_limite(text, int, int, boolean) from public, anon, authenticated;

-- Para las rutas /api de la app (con sesión). Los números los pone la base, no quien llama.
create or replace function public.limite_api(p_accion text)
returns void language plpgsql volatile security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'entra a tu cuenta'; end if;
  case p_accion
    when 'ubicacion' then perform public.pm_exigir_limite('api:ubicacion', 30, 600, false);
    when 'refrescar' then perform public.pm_exigir_limite('api:refrescar', 120, 600, false);
    else raise exception 'acción desconocida';
  end case;
end $$;
revoke all on function public.limite_api(text) from public, anon;
grant execute on function public.limite_api(text) to authenticated;

-- Límites dentro de las funciones que llaman los usuarios (se agrega al inicio de cada una)
do $$
declare
  r record; f regprocedure; def text; nuevo text;
begin
  for r in select * from (values
      ('crear_invitacion',    'invitar',          20,  3600,  true),
      ('cancelar_invitacion', 'cancelar_inv',     30,  3600,  true),
      ('aceptar_invitacion',  'aceptar_inv',      10,  3600,  true),
      ('quitar_miembro',      'quitar_miembro',   30,  3600,  true),
      ('salir_de_tienda',     'salir_tienda',     10,  3600,  true),
      ('guardar_sucursales',  'sucursales',       60,  3600,  true),
      ('pedir_plan_pro',      'pedir_pro',         5, 86400,  true),
      ('registrar_error',     'error',            30,    60,  true),
      ('eliminar_mi_cuenta',  'eliminar_cuenta',   5,  3600,  true)
    ) as t(fn, accion, maximo, segundos, por_ip)
  loop
    for f in select p.oid::regprocedure from pg_proc p
             where p.pronamespace = 'public'::regnamespace and p.proname = r.fn
               and p.prolang = (select oid from pg_language where lanname = 'plpgsql') and p.provolatile = 'v'
    loop
      def := pg_get_functiondef(f);
      if position('pm_exigir_limite' in def) = 0 then
        nuevo := regexp_replace(def, E'\\nbegin\\n',
          format(E'\nbegin\n  perform public.pm_exigir_limite(%L, %s, %s, %s);\n', r.accion, r.maximo, r.segundos, r.por_ip::text));
        if nuevo = def then raise notice 'no se pudo agregar límite a %', f; else execute nuevo; end if;
      end if;
    end loop;
  end loop;
end $$;

-- registrar_error lo llama la página cuando falla algo: si se pasa del límite, que no rompa nada
-- (el límite lanza un error; el navegador lo ignora). Igual se guarda como máximo 60 por minuto en total.

-- Escrituras directas a las tablas (productos, variantes, tiendas, perfiles, pedidos)
create or replace function public.pm_limite_escrituras()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null then   -- solo lo que hace un usuario con sesión
    perform public.pm_exigir_limite(tg_table_name || ':' || lower(tg_op), tg_argv[0]::int, tg_argv[1]::int, false);
  end if;
  return null;
end $$;
revoke all on function public.pm_limite_escrituras() from public, anon, authenticated;

drop trigger if exists limite_productos_ins on public.productos;
create trigger limite_productos_ins after insert on public.productos for each statement execute function public.pm_limite_escrituras('120', '3600');
drop trigger if exists limite_productos_upd on public.productos;
create trigger limite_productos_upd after update on public.productos for each statement execute function public.pm_limite_escrituras('600', '3600');
drop trigger if exists limite_productos_del on public.productos;
create trigger limite_productos_del after delete on public.productos for each statement execute function public.pm_limite_escrituras('120', '3600');
drop trigger if exists limite_variantes on public.variantes;
create trigger limite_variantes after insert or update or delete on public.variantes for each statement execute function public.pm_limite_escrituras('1500', '3600');
drop trigger if exists limite_tiendas_ins on public.tiendas;
create trigger limite_tiendas_ins after insert on public.tiendas for each statement execute function public.pm_limite_escrituras('3', '86400');
drop trigger if exists limite_tiendas_upd on public.tiendas;
create trigger limite_tiendas_upd after update on public.tiendas for each statement execute function public.pm_limite_escrituras('200', '3600');
drop trigger if exists limite_perfiles on public.perfiles;
create trigger limite_perfiles after insert or update on public.perfiles for each statement execute function public.pm_limite_escrituras('60', '3600');
drop trigger if exists limite_pedidos_upd on public.pedidos;
create trigger limite_pedidos_upd after update on public.pedidos for each statement execute function public.pm_limite_escrituras('1000', '3600');

-- ===== 3. Validación en la base de lo que escriben los usuarios =====
-- (la página ya valida, pero alguien puede llamar a la base directamente)
do $$
declare r record; fallo text := '';
begin
  for r in select * from (values
    ('tiendas',   'tiendas_descripcion_largo', $c$char_length(descripcion) <= 300$c$),
    ('tiendas',   'tiendas_logo_url_propia',   $c$logo_url is null or logo_url ~ '^https://[a-z0-9]+\.supabase\.co/storage/v1/object/public/fotos/[0-9a-f-]{36}/[A-Za-z0-9_-]{1,80}\.(jpg|jpeg|png|webp)$'$c$),
    ('tiendas',   'tiendas_pagos_validos',     $c$pagos <@ array['Yape','Plin','Transferencia','Contra entrega']::text[]$c$),
    ('tiendas',   'tiendas_agencias_validas',  $c$agencias <@ array['Shalom','Olva Courier','Marvisur','Cruz del Sur Cargo','Flores','Otra agencia']::text[]$c$),
    ('productos', 'productos_categoria_largo', $c$char_length(categoria) between 1 and 40$c$),
    ('productos', 'productos_foto_url_propia', $c$foto_url is null or foto_url ~ '^https://[a-z0-9]+\.supabase\.co/storage/v1/object/public/fotos/[0-9a-f-]{36}/[A-Za-z0-9_-]{1,80}\.(jpg|jpeg|png|webp)$'$c$),
    ('variantes', 'variantes_orden_rango',     $c$orden between 0 and 999$c$),
    ('sucursales','sucursales_orden_rango',    $c$orden between 0 and 9$c$),
    ('pedidos',   'pedidos_datos_cliente',     $c$char_length(cliente_nombre) <= 80 and cliente_celular ~ '^9[0-9]{8}$' and char_length(ciudad) <= 40 and char_length(agencia) <= 40 and char_length(pago) <= 30 and jsonb_typeof(items) = 'array'$c$),
    ('pedidos',   'pedidos_comprobante_largo', $c$comprobante is null or char_length(comprobante) <= 200$c$),
    ('errores',   'errores_largos',            $c$char_length(mensaje) <= 600 and char_length(coalesce(ruta, '')) <= 300 and char_length(coalesce(detalle, '')) <= 8000$c$)
  ) as t(tabla, nombre, regla)
  loop
    if not exists (select 1 from pg_constraint where conname = r.nombre) then
      execute format('alter table public.%I add constraint %I check (%s) not valid', r.tabla, r.nombre, r.regla);
    end if;
    begin
      execute format('alter table public.%I validate constraint %I', r.tabla, r.nombre);
    exception when others then
      fallo := fallo || r.nombre || ' ';   -- hay datos viejos que no cumplen: la regla vale para lo nuevo
    end;
  end loop;
  if fallo <> '' then raise notice 'reglas solo para datos nuevos: %', fallo; end if;
end $$;

-- Fotos públicas: solo imágenes y hasta 2 MB (antes cualquier archivo de cualquier tamaño)
update storage.buckets
set file_size_limit = 2097152, allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
where id = 'fotos';

select 'ok' as fase25,
  (select count(*) from pg_trigger where tgname like 'limite_%') as disparadores,
  (select count(*) from pg_proc where pronamespace = 'public'::regnamespace and pg_get_functiondef(oid) like '%pm_exigir_limite(%' and proname <> 'pm_exigir_limite') as funciones_con_limite,
  (select count(*) from pg_constraint where conname in ('tiendas_descripcion_largo','tiendas_logo_url_propia','tiendas_pagos_validos','tiendas_agencias_validas','productos_categoria_largo','productos_foto_url_propia','variantes_orden_rango','sucursales_orden_rango','pedidos_datos_cliente','pedidos_comprobante_largo','errores_largos') and convalidated) as reglas_validadas,
  (select count(*) from pg_proc where proname = 'registrar_pedido' and pg_get_functiondef(oid) like '%pm_ip()%') as pedido_con_ip_real,
  (select file_size_limit from storage.buckets where id = 'fotos') as fotos_max;
