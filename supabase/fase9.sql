-- PedidoMayor · Fase 9: comprobante de pago (captura de Yape / Plin / transferencia)
-- Se puede correr más de una vez.
-- El cliente sube la foto desde /<tienda>/pago/<codigo>; solo el dueño de la tienda la puede ver.

alter table public.pedidos add column if not exists comprobante text;            -- ruta en el bucket privado
alter table public.pedidos add column if not exists comprobante_subido timestamptz;

-- Carpeta PRIVADA (no hay enlace público). Máximo 3 MB por foto, solo imágenes.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('comprobantes', 'comprobantes', false, 3145728, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- ¿Se puede subir esta foto? Ruta: <id-del-pedido>/<uuid>.jpg, pedido Nuevo de los últimos 7 días, máximo 3 fotos.
create or replace function public.comprobante_puede_subir(p_nombre text)
returns boolean
language plpgsql stable security definer set search_path = public as $$
declare v_id uuid;
begin
  if p_nombre !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$' then return false; end if;
  v_id := split_part(p_nombre, '/', 1)::uuid;
  return exists (select 1 from public.pedidos where id = v_id and estado = 'nuevo' and creado > now() - interval '7 days')
     and (select count(*) from storage.objects where bucket_id = 'comprobantes' and name like v_id::text || '/%') < 3;
end $$;
revoke all on function public.comprobante_puede_subir(text) from public;
grant execute on function public.comprobante_puede_subir(text) to anon, authenticated;

drop policy if exists "comprobantes: subir" on storage.objects;
create policy "comprobantes: subir" on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'comprobantes' and public.comprobante_puede_subir(name));

drop policy if exists "comprobantes: ver los de mi tienda" on storage.objects;
create policy "comprobantes: ver los de mi tienda" on storage.objects for select to authenticated
  using (bucket_id = 'comprobantes' and exists (
    select 1 from public.pedidos p join public.tiendas t on t.id = p.tienda_id
    where p.id::text = split_part(name, '/', 1) and t.dueno = auth.uid()));

-- Lo mínimo que necesita la página de pago (sin datos del cliente)
create or replace function public.pedido_para_pago(p_slug text, p_codigo text)
returns table (id uuid, codigo text, total numeric, unidades int, estado text, pago text,
               tiene_comprobante boolean, puede_subir boolean)
language sql stable security definer set search_path = public as $$
  select p.id, p.codigo, p.total, p.unidades, p.estado, p.pago, p.comprobante is not null,
         p.estado = 'nuevo' and p.creado > now() - interval '7 days'
         and (select count(*) from storage.objects o where o.bucket_id = 'comprobantes' and o.name like p.id::text || '/%') < 3
  from public.pedidos p join public.tiendas t on t.id = p.tienda_id
  where t.slug = p_slug and p.codigo = upper(left(coalesce(p_codigo, ''), 10))
$$;
revoke all on function public.pedido_para_pago(text, text) from public;
grant execute on function public.pedido_para_pago(text, text) to anon, authenticated;

-- Después de subir la foto: se anota en el pedido (solo si la foto existe y es de ese pedido)
create or replace function public.registrar_comprobante(p_slug text, p_codigo text, p_ruta text)
returns boolean
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  select p.id into v_id from public.pedidos p join public.tiendas t on t.id = p.tienda_id
  where t.slug = p_slug and p.codigo = upper(left(coalesce(p_codigo, ''), 10)) and p.estado = 'nuevo';
  if v_id is null then raise exception 'pedido no encontrado'; end if;
  if split_part(coalesce(p_ruta, ''), '/', 1) <> v_id::text
     or not exists (select 1 from storage.objects where bucket_id = 'comprobantes' and name = p_ruta) then
    raise exception 'comprobante no encontrado';
  end if;
  update public.pedidos set comprobante = p_ruta, comprobante_subido = now() where id = v_id;
  return true;
end $$;
revoke all on function public.registrar_comprobante(text, text, text) from public;
grant execute on function public.registrar_comprobante(text, text, text) to anon, authenticated;

-- Aviso por correo al dueño cuando llega un comprobante (usa la misma clave de Brevo de la fase 8)
create or replace function public.pedidos_avisar_comprobante()
returns trigger
language plpgsql security definer set search_path = public as $$
declare
  t public.tiendas;
  v_correo text;
  v_clave text;
begin
  begin
    if new.comprobante is null or new.comprobante is not distinct from old.comprobante then return null; end if;
    select * into t from public.tiendas where id = new.tienda_id;
    if not found or not t.avisar_pedidos then return null; end if;
    select email into v_correo from auth.users where id = t.dueno;
    select decrypted_secret into v_clave from vault.decrypted_secrets where name = 'brevo_api_key' limit 1;
    if v_correo is null or coalesce(v_clave, '') = '' then return null; end if;
    perform net.http_post(
      url := 'https://api.brevo.com/v3/smtp/email',
      headers := jsonb_build_object('api-key', v_clave, 'content-type', 'application/json', 'accept', 'application/json'),
      body := jsonb_build_object(
        'sender', jsonb_build_object('name', 'PedidoMayor', 'email', 'floraapaza.contacto@gmail.com'),
        'to', jsonb_build_array(jsonb_build_object('email', v_correo)),
        'subject', 'Comprobante de pago · pedido N.° ' || new.codigo || ' · S/ ' || to_char(new.total, 'FM999999990.00'),
        'htmlContent', '<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;color:#1d1116">'
          || '<h2 style="color:#b0124f">🧾 Llegó un comprobante de pago</h2>'
          || '<p><b>' || pm_html(new.cliente_nombre) || '</b> subió la captura de su pago del pedido <b>N.° ' || pm_html(new.codigo)
          || '</b> por <b>S/ ' || to_char(new.total, 'FM999999990.00') || '</b> (' || pm_html(new.pago) || ').</p>'
          || '<p>Revisa en tu Yape, Plin o banco que el dinero haya llegado y luego marca el pedido como <b>pagado</b>.</p>'
          || '<p style="text-align:center;margin:24px 0"><a href="https://pedidomayor.vercel.app/panel/pedidos" '
          || 'style="background:#b0124f;color:#fff;padding:12px 22px;border-radius:12px;text-decoration:none;font-weight:bold">Ver comprobante</a></p>'
          || '<p style="font-size:12px;color:#5d4650">Una captura se puede falsificar: confirma siempre el pago en tu aplicación antes de enviar.</p></div>'
      )
    );
  exception when others then
    raise warning 'aviso de comprobante no enviado: %', sqlerrm;
  end;
  return null;
end $$;
revoke all on function public.pedidos_avisar_comprobante() from public, anon, authenticated;

drop trigger if exists pedidos_aviso_comprobante on public.pedidos;
create trigger pedidos_aviso_comprobante after update of comprobante on public.pedidos
  for each row execute function public.pedidos_avisar_comprobante();

select 'ok' as fase9,
       (select public from storage.buckets where id = 'comprobantes') as bucket_publico,
       has_column_privilege('authenticated', 'public.pedidos', 'comprobante', 'update') as dueno_edita_comprobante;
