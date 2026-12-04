-- PedidoMayor · Fase 8: aviso por correo al dueño cuando llega un pedido nuevo
-- Se puede correr más de una vez.
-- Requiere una clave de API de Brevo guardada en Supabase Vault con el nombre `brevo_api_key`
-- (Integrations → Vault → Add new secret). Sin esa clave, los pedidos se guardan igual y no se envía nada.

create extension if not exists pg_net;

-- Cada dueño decide si quiere los avisos (por defecto sí)
alter table public.tiendas add column if not exists avisar_pedidos boolean not null default true;

-- Escapa texto para meterlo en el HTML del correo
create or replace function public.pm_html(p text)
returns text language sql immutable as $$
  select replace(replace(replace(replace(coalesce(p, ''), '&', '&amp;'), '<', '&lt;'), '>', '&gt;'), '"', '&quot;')
$$;

create or replace function public.pedidos_avisar()
returns trigger
language plpgsql security definer set search_path = public as $$
declare
  t public.tiendas;
  v_correo text;
  v_clave text;
  v_filas text := '';
  it jsonb;
  v_html text;
begin
  begin
    select * into t from public.tiendas where id = new.tienda_id;
    if not found or not t.avisar_pedidos then return null; end if;
    select email into v_correo from auth.users where id = t.dueno;
    select decrypted_secret into v_clave from vault.decrypted_secrets where name = 'brevo_api_key' limit 1;
    if v_correo is null or coalesce(v_clave, '') = '' then return null; end if;

    for it in select * from jsonb_array_elements(new.items) loop
      v_filas := v_filas || '<tr><td style="padding:6px 0;border-bottom:1px solid #eee">'
        || (it->>'cantidad') || ' × ' || pm_html(it->>'nombre')
        || case when it ? 'variante' then ' <b>(' || pm_html(it->>'variante') || ')</b>' else '' end
        || '</td><td style="padding:6px 0;border-bottom:1px solid #eee;text-align:right;white-space:nowrap">S/ '
        || to_char((it->>'subtotal')::numeric, 'FM999999990.00') || '</td></tr>';
    end loop;

    v_html := '<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;color:#1d1116">'
      || '<h2 style="color:#b0124f;margin-bottom:4px">🛍️ Pedido nuevo N.° ' || pm_html(new.codigo) || '</h2>'
      || '<p style="margin-top:0;color:#5d4650">' || pm_html(t.nombre) || '</p>'
      || '<p><b>' || pm_html(new.cliente_nombre) || '</b> · ' || pm_html(new.ciudad) || '<br>'
      || 'Celular: ' || pm_html(new.cliente_celular) || '<br>'
      || 'Envío: ' || pm_html(new.agencia) || ' · Pago: ' || pm_html(new.pago) || '</p>'
      || '<table style="width:100%;border-collapse:collapse;font-size:14px">' || v_filas
      || '<tr><td style="padding:8px 0"><b>' || new.unidades || ' unidades</b></td>'
      || '<td style="padding:8px 0;text-align:right"><b>S/ ' || to_char(new.total, 'FM999999990.00') || '</b></td></tr></table>'
      || '<p style="text-align:center;margin:24px 0"><a href="https://pedidomayor.vercel.app/panel/pedidos" '
      || 'style="background:#b0124f;color:#fff;padding:12px 22px;border-radius:12px;text-decoration:none;font-weight:bold">Ver en mi panel</a></p>'
      || '<p style="font-size:12px;color:#5d4650">Antes de separar la mercadería, confirma el pedido con tu cliente por WhatsApp. '
      || 'Puedes apagar estos avisos en tu panel → Perfil.</p></div>';

    perform net.http_post(
      url := 'https://api.brevo.com/v3/smtp/email',
      headers := jsonb_build_object('api-key', v_clave, 'content-type', 'application/json', 'accept', 'application/json'),
      body := jsonb_build_object(
        'sender', jsonb_build_object('name', 'PedidoMayor', 'email', 'floraapaza.contacto@gmail.com'),
        'to', jsonb_build_array(jsonb_build_object('email', v_correo)),
        'subject', 'Pedido nuevo N.° ' || new.codigo || ' · S/ ' || to_char(new.total, 'FM999999990.00') || ' · ' || new.cliente_nombre,
        'htmlContent', v_html
      )
    );
  exception when others then
    raise warning 'aviso de pedido no enviado: %', sqlerrm;   -- el pedido se guarda igual
  end;
  return null;
end $$;
revoke all on function public.pedidos_avisar() from public, anon, authenticated;

drop trigger if exists pedidos_aviso on public.pedidos;
create trigger pedidos_aviso after insert on public.pedidos
  for each row execute function public.pedidos_avisar();

select 'ok' as fase8,
       exists (select 1 from vault.decrypted_secrets where name = 'brevo_api_key') as clave_brevo_guardada;
