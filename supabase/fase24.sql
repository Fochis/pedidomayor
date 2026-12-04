-- PedidoMayor · Fase 24: más pedidos por conexión a internet
-- Se puede correr más de una vez. Necesita la fase 13.
-- Antes: 15 pedidos por hora desde la misma conexión. Muchos clientes de una empresa pueden
-- compartir la misma (wifi de oficina, o el mismo operador móvil), así que se sube a 60.
-- Se mantienen: 5 por hora por celular en cada tienda y 300 al día por tienda
-- (el plan gratis de Brevo envía hasta 300 correos al día).

do $$
declare f regprocedure; def text;
begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname = 'registrar_pedido'
  loop
    def := pg_get_functiondef(f);
    if def like '%ip_huella = v_huella and creado > now() - interval ''1 hour'') >= 15%' then
      execute replace(def,
        'ip_huella = v_huella and creado > now() - interval ''1 hour'') >= 15',
        'ip_huella = v_huella and creado > now() - interval ''1 hour'') >= 60');
    end if;
  end loop;
end $$;

select 'ok' as fase24,
  (select count(*) from pg_proc where proname = 'registrar_pedido'
     and pg_get_functiondef(oid) like '%>= 60%') as con_limite_60,
  (select count(*) from pg_proc where proname = 'registrar_pedido'
     and pg_get_functiondef(oid) like '%>= 15%') as con_limite_15;
