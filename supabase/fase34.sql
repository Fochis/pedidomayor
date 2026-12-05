-- PedidoMayor · Fase 34: el cliente sigue su pedido
-- Se puede correr más de una vez. Necesita las fases 26, 31 y 32.
--
-- La página /<tienda>/pago/<código> ahora muestra el estado del pedido (recibido, pagado, enviado,
-- listo para recoger o cancelado), el número de guía y lo que pidió.
-- Solo con el código del pedido (6 a 10 letras y números al azar). Por seguridad NO devuelve
-- el nombre ni el celular del cliente, ni la clave de recojo de la agencia (esa va solo por WhatsApp).
-- Mismo freno que pedido_para_pago: 100 códigos equivocados en una hora → la tienda deja de responder una hora.

create or replace function public.seguimiento_pedido(p_slug text, p_codigo text)
returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare
  v_clave text := 't:' || left(coalesce(p_slug, ''), 60);
  r jsonb;
begin
  if (select count(*) from public.limites l
      where l.accion = 'pago:fallo' and l.clave = v_clave and l.creado > now() - interval '1 hour') >= 100 then
    raise exception 'demasiados intentos, espera un momento';
  end if;
  select jsonb_build_object(
      'id', p.id, 'codigo', p.codigo, 'estado', p.estado, 'creado', p.creado, 'actualizado', p.actualizado,
      'total', p.total, 'ahorro', p.ahorro, 'unidades', p.unidades, 'pago', p.pago, 'agencia', p.agencia, 'ciudad', p.ciudad,
      'guia', p.guia,
      'cancelado_solo', p.cancelado_solo,
      'tiene_comprobante', p.comprobante is not null,
      'puede_subir', p.estado = 'nuevo' and p.creado > now() - interval '7 days'
        and (select count(*) from storage.objects o where o.bucket_id = 'comprobantes' and o.name like p.id::text || '/%') < 3,
      'cancela_el', case when p.estado = 'nuevo' and p.comprobante is null and t.cancelar_sin_pago_dias is not null
                         then p.creado + make_interval(days => t.cancelar_sin_pago_dias) end,
      'items', coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
                  'nombre', i->>'nombre', 'variante', i->>'variante', 'cantidad', (i->>'cantidad')::int,
                  'pidio', (i->>'pidio')::int, 'precio', (i->>'precio')::numeric, 'subtotal', (i->>'subtotal')::numeric)))
                 from jsonb_array_elements(p.items) i), '[]'::jsonb))
    into r
  from public.pedidos p join public.tiendas t on t.id = p.tienda_id
  where t.slug = p_slug and p.codigo = upper(left(coalesce(p_codigo, ''), 10));
  if r is null then
    insert into public.limites (accion, clave) values ('pago:fallo', v_clave);
  end if;
  return r;
end $$;
revoke all on function public.seguimiento_pedido(text, text) from public;
grant execute on function public.seguimiento_pedido(text, text) to anon, authenticated;

select 'ok' as fase34,
  has_function_privilege('anon', 'public.seguimiento_pedido(text,text)', 'execute') as anon_puede_ver,
  position('cliente_celular' in pg_get_functiondef('public.seguimiento_pedido(text,text)'::regprocedure)) = 0
    and position('guia_clave' in pg_get_functiondef('public.seguimiento_pedido(text,text)'::regprocedure)) = 0 as sin_datos_privados;
