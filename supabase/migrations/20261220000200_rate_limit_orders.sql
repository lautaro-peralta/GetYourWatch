-- Tope de pedidos para frenar bots: nadie puede llenar el panel con pedidos falsos.
-- Si se pasa el tope, la web igual abre WhatsApp (el pedido no queda registrado).
--  · Sin cuenta: 20 pedidos cada 10 minutos entre todos los visitantes anónimos.
--  · Con cuenta: 5 pedidos cada 10 minutos por persona.
create index if not exists orders_created_at_idx on public.orders (created_at);

create or replace function public.place_order(product_ids text[], promo_code text default null)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  q jsonb;
  v_recent int;
  v_id bigint;
begin
  if uid is null then
    perform pg_advisory_xact_lock(hashtext('gyw_anon_orders'));
    select count(*) into v_recent from public.orders
    where user_id is null and created_at > now() - interval '10 minutes';
    if v_recent >= 20 then
      raise exception 'Hay muchos pedidos en este momento. Probá en unos minutos o escribinos por WhatsApp.';
    end if;
  else
    perform pg_advisory_xact_lock(hashtext('gyw_user_orders:' || uid::text));
    select count(*) into v_recent from public.orders
    where user_id = uid and created_at > now() - interval '10 minutes';
    if v_recent >= 5 then
      raise exception 'Ya registraste varios pedidos seguidos. Esperá unos minutos o escribinos por WhatsApp.';
    end if;
  end if;

  q := public.quote_cart(product_ids, promo_code);

  insert into public.orders (user_id, promo_code, discount_source, discount_pct, subtotal, total)
  values (
    uid,
    q ->> 'promo_code',
    q ->> 'source',
    (q ->> 'pct')::int,
    (q ->> 'subtotal')::numeric,
    (q ->> 'total')::numeric
  )
  returning id into v_id;

  insert into public.order_items (order_id, product_id, price)
  select v_id, p.id, p.price from public.products p
  where p.id = any (product_ids) and p.active;

  return q || jsonb_build_object('order_id', v_id);
end;
$$;

revoke all on function public.place_order(text[], text) from public, anon, authenticated;
grant execute on function public.place_order(text[], text) to anon, authenticated;
