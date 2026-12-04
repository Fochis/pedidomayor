-- Datos de EJEMPLO para la tienda de prueba "textil": stock y pedidos de muestra.
-- Los pedidos de ejemplo tienen código que empieza con "EJ" y celulares 900 000 0xx.
-- Para borrarlos: delete from public.pedidos where codigo like 'EJ%';
do $$
declare
  t uuid;
  i int;
  p record;
  cant int;
  precio numeric;
  v_items jsonb;
  v_total numeric;
  v_ahorro numeric;
  v_unid int;
  v_estado text;
  v_fecha timestamptz;
  nombres text[] := array['Rosa Quispe Mamani','Carlos Huamán Torres','Lucía Condori Paredes','Miguel Flores Ramos','Ana Ccori Huanca',
    'Jorge Mendoza Salas','Elena Choque Ticona','Luis Pari Vargas','Marta Cruz Gutiérrez','Pedro Yupanqui Soto',
    'Sonia Calla Mamani','Raúl Chambi Coaquira','Gladys Ramos Quispe','Víctor Layme Ccama','Diana Torres Ríos'];
  ciudades text[] := array['Lima','Arequipa','Cusco','Puno','Juliaca','Tacna','Trujillo','Huancayo','Lima','Arequipa','Piura','Chiclayo'];
  agencias text[] := array['Shalom','Olva Courier','Marvisur','Cruz del Sur Cargo','Shalom'];
  pagos text[] := array['Yape','Yape','Plin','Transferencia'];
begin
  select id into t from public.tiendas where slug = 'textil';
  if t is null then raise notice 'no existe la tienda textil'; return; end if;

  -- Stock inicial realista (solo productos sin stock)
  update public.productos
     set stock = (array[0, 5, 8, 36, 48, 60, 72, 96, 120, 144, 180, 240, 300])[1 + floor(random() * 13)::int],
         stock_minimo = greatest(6, minimo_mayor)
   where tienda_id = t and stock is null;

  if exists (select 1 from public.pedidos where tienda_id = t and codigo like 'EJ%') then return; end if;

  for i in 1..40 loop
    v_items := '[]'; v_total := 0; v_ahorro := 0; v_unid := 0;
    for p in select * from public.productos where tienda_id = t and activo order by random() limit 1 + floor(random() * 4)::int loop
      cant := (array[3, 6, 6, 12, 12, 12, 24, 24, 36, 48])[1 + floor(random() * 10)::int];
      precio := case when cant >= p.minimo_mayor then p.precio_mayor else p.precio_menor end;
      v_items := v_items || jsonb_build_object('producto_id', p.id, 'nombre', p.nombre, 'cantidad', cant,
        'precio', precio, 'por_mayor', cant >= p.minimo_mayor, 'subtotal', cant * precio);
      v_total := v_total + cant * precio;
      v_ahorro := v_ahorro + cant * (p.precio_menor - precio);
      v_unid := v_unid + cant;
    end loop;

    v_estado := case when i <= 4 then 'nuevo' when i <= 7 then 'pagado' when i <= 10 then 'enviado'
                     when i <= 27 then 'entregado' when i <= 29 then 'cancelado' else 'entregado' end;
    v_fecha := case when i <= 4 then now() - random() * interval '30 hours'
                    when i <= 29 then now() - interval '1 day' - random() * interval '28 days'
                    else now() - interval '31 days' - random() * interval '28 days' end;

    insert into public.pedidos (codigo, tienda_id, cliente_nombre, cliente_celular, ciudad, agencia, pago,
                                items, unidades, total, ahorro, estado, stock_descontado, creado, actualizado)
    values ('EJ' || upper(substr(md5(random()::text), 1, 4)), t,
            nombres[1 + floor(random() * array_length(nombres, 1))::int],
            '9000000' || lpad((i % 100)::text, 2, '0'),
            ciudades[1 + floor(random() * array_length(ciudades, 1))::int],
            agencias[1 + floor(random() * array_length(agencias, 1))::int],
            pagos[1 + floor(random() * array_length(pagos, 1))::int],
            v_items, v_unid, v_total, v_ahorro, v_estado,
            v_estado in ('pagado', 'enviado', 'entregado'), v_fecha, v_fecha)
    on conflict (tienda_id, codigo) do nothing;
  end loop;
end $$;
