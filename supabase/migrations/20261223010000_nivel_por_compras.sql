-- El nivel del club pasa a depender de las compras y no de la antigüedad de la cuenta.
-- Cuentan los pedidos pagados o entregados, más las compras por fuera de la web que anote un administrador.

alter table public.profiles add column extra_purchases int not null default 0 check (extra_purchases >= 0);

-- Un cliente puede cambiar su nombre, nada más: las compras de más y la fecha de alta solo las toca un admin.
create or replace function public.protect_profile()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is not null and not public.is_admin() then
    new.is_admin := old.is_admin;
    new.member_since := old.member_since;
    new.extra_purchases := old.extra_purchases;
  end if;
  new.email := old.email;
  new.id := old.id;
  return new;
end;
$$;

create or replace function public.purchases_of(uid uuid)
returns int language sql stable security definer set search_path = '' as $$
  select (select count(*) from public.orders where user_id = uid and status in ('pagado', 'entregado'))::int
    + coalesce((select extra_purchases from public.profiles where id = uid), 0);
$$;

-- Mismos niveles que TIERS en src/data/catalog.ts: si cambian, cambiar los dos.
drop function public.tier_pct(int);
drop function public.tier_name(int);
create function public.tier_pct(purchases int)
returns int language sql immutable set search_path = '' as $$
  select case when purchases >= 5 then 18 when purchases >= 3 then 12 when purchases >= 1 then 7 else 0 end;
$$;
create function public.tier_name(purchases int)
returns text language sql immutable set search_path = '' as $$
  select case when purchases >= 5 then 'Platino' when purchases >= 3 then 'Oro' when purchases >= 1 then 'Titanio' else 'Acero' end;
$$;

create or replace function public.quote_cart(product_ids text[], promo_code text default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  v_subtotal numeric(10, 2);
  v_count int;
  v_purchases int := 0;
  v_tier_pct int := 0;
  v_promo public.promos;
  v_promo_error text;
  v_pct int;
  v_source text;
begin
  if product_ids is null or cardinality(product_ids) = 0 or cardinality(product_ids) > 20 then
    raise exception 'El carrito tiene que tener entre 1 y 20 relojes.';
  end if;

  select coalesce(sum(price), 0), count(*) into v_subtotal, v_count
  from public.products where id = any (product_ids) and active;
  if v_count <> cardinality(array(select distinct unnest(product_ids))) then
    raise exception 'Alguno de los relojes ya no está disponible.';
  end if;

  if uid is not null then
    v_purchases := public.purchases_of(uid);
    v_tier_pct := public.tier_pct(v_purchases);
  end if;

  if nullif(trim(promo_code), '') is not null then
    select * into v_promo from public.promos where code = upper(trim(promo_code));
    if v_promo.code is null or not v_promo.active then
      v_promo_error := 'Ese cupón no existe o ya venció.';
      v_promo := null;
    elsif v_promo.first_purchase_only and v_purchases > 0 then
      v_promo_error := 'Ese cupón es solo para la primera compra.';
      v_promo := null;
    end if;
  end if;

  v_pct := greatest(v_tier_pct, coalesce(v_promo.percent, 0));
  v_source := case
    when v_pct = 0 then null
    when v_promo.code is not null and v_promo.percent >= v_tier_pct then 'Cupón ' || v_promo.code
    else 'Nivel ' || public.tier_name(v_purchases)
  end;

  return jsonb_build_object(
    'subtotal', v_subtotal,
    'pct', v_pct,
    'source', v_source,
    'promo_code', v_promo.code,
    'promo_error', v_promo_error,
    'total', round(v_subtotal * (1 - v_pct / 100.0), 2)
  );
end;
$$;

-- Clientes para el panel: compras totales y, aparte, las anotadas a mano. Solo admin.
drop function public.admin_customers();
create function public.admin_customers()
returns table (id uuid, email text, name text, is_admin boolean, purchases int, extra_purchases int)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'Solo administradores.';
  end if;
  return query
    select p.id, p.email, p.name, p.is_admin, public.purchases_of(p.id), p.extra_purchases
    from public.profiles p
    order by p.created_at desc;
end;
$$;

drop function public.months_since(timestamptz);

revoke execute on function public.tier_pct(int), public.tier_name(int), public.admin_customers() from public, anon, authenticated;
grant execute on function public.admin_customers() to authenticated;
