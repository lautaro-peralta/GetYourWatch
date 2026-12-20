-- GetYourWatch · esquema inicial
-- Cuentas (Supabase Auth + perfiles), catálogo, cupones y pedidos.
-- Los precios, descuentos y totales se calculan en la base: el navegador solo
-- manda qué relojes y qué cupón, nunca montos.

-- ───────────── Perfiles ─────────────
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  email text not null,
  name text not null default '',
  is_admin boolean not null default false,
  member_since timestamptz not null default now(), -- la antigüedad cuenta desde acá
  created_at timestamptz not null default now()
);

-- Mails que pasan a ser administradores al crear su cuenta (o ya mismo, si existen).
-- Sin políticas: solo se edita desde el panel de Supabase / SQL.
create table public.admin_emails (
  email text primary key check (email = lower(email))
);

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select is_admin from public.profiles where id = (select auth.uid())), false);
$$;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, name, is_admin)
  values (
    new.id,
    lower(new.email),
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'name'), ''), split_part(new.email, '@', 1)),
    exists (select 1 from public.admin_emails a where a.email = lower(new.email))
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Un cliente puede cambiar su nombre, nada más. El admin puede cambiar la antigüedad.
create or replace function public.protect_profile()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is not null and not public.is_admin() then
    new.is_admin := old.is_admin;
    new.member_since := old.member_since;
  end if;
  new.email := old.email;
  new.id := old.id;
  return new;
end;
$$;

create trigger profiles_protect
  before update on public.profiles
  for each row execute function public.protect_profile();

-- Si un mail de admin_emails ya tiene cuenta, se le da el rol al cargarlo.
create or replace function public.sync_admin_email()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set is_admin = true where email = new.email;
  return new;
end;
$$;

create trigger admin_emails_sync
  after insert on public.admin_emails
  for each row execute function public.sync_admin_email();

alter table public.profiles enable row level security;
alter table public.admin_emails enable row level security;

create policy "perfil propio o admin" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()));
create policy "editar perfil propio o admin" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()))
  with check (id = (select auth.uid()) or (select public.is_admin()));

-- ───────────── Catálogo ─────────────
create table public.products (
  id text primary key,
  brand text not null,
  line text not null,
  ref text not null,
  nickname text,
  movement text not null check (movement in ('Automático', 'Solar', 'Cuarzo')),
  style text not null check (style in ('Diver', 'Deportivo', 'Cronógrafo', 'Vestir')),
  price numeric(10, 2) not null check (price > 0),
  featured boolean not null default false,
  image text not null default '',
  photo text not null default 'real' check (photo in ('real', 'ilustrativa')),
  blurb text not null default '',
  specs jsonb not null default '[]',
  details jsonb not null default '[]',
  sort int not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.products enable row level security;
create policy "catálogo visible" on public.products
  for select to anon, authenticated
  using (active or (select public.is_admin()));
create policy "admin crea relojes" on public.products
  for insert to authenticated with check ((select public.is_admin()));
create policy "admin edita relojes" on public.products
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admin borra relojes" on public.products
  for delete to authenticated using ((select public.is_admin()));

-- ───────────── Cupones ─────────────
create table public.promos (
  code text primary key check (code ~ '^[A-Z0-9]{4,16}$'),
  percent int not null check (percent between 1 and 50),
  first_purchase_only boolean not null default true,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.promos enable row level security;
-- La lista completa solo la ve el admin; los clientes validan con quote_cart().
create policy "admin ve cupones" on public.promos
  for select to authenticated using ((select public.is_admin()));
create policy "admin crea cupones" on public.promos
  for insert to authenticated with check ((select public.is_admin()));
create policy "admin edita cupones" on public.promos
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

-- ───────────── Pedidos ─────────────
create table public.orders (
  id bigint generated always as identity primary key,
  user_id uuid references public.profiles on delete set null,
  status text not null default 'pendiente'
    check (status in ('pendiente', 'pagado', 'entregado', 'cancelado')),
  promo_code text references public.promos on update cascade,
  discount_source text,
  discount_pct int not null default 0,
  subtotal numeric(10, 2) not null,
  total numeric(10, 2) not null,
  created_at timestamptz not null default now()
);
create index orders_user_id_idx on public.orders (user_id);
create index orders_promo_code_idx on public.orders (promo_code);

create table public.order_items (
  order_id bigint not null references public.orders on delete cascade,
  product_id text not null references public.products on update cascade,
  price numeric(10, 2) not null,
  primary key (order_id, product_id)
);
create index order_items_product_id_idx on public.order_items (product_id);

alter table public.orders enable row level security;
alter table public.order_items enable row level security;
-- Los pedidos se crean solo con place_order(); acá se leen y el admin cambia el estado.
create policy "pedidos propios o admin" on public.orders
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
create policy "admin cambia estado" on public.orders
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "ítems de pedidos visibles" on public.order_items
  for select to authenticated
  using (exists (
    select 1 from public.orders o
    where o.id = order_id and (o.user_id = (select auth.uid()) or (select public.is_admin()))
  ));

-- ───────────── Reglas de negocio ─────────────
-- Mismos niveles que TIERS en src/data/catalog.ts: si cambian, cambiar los dos.
create or replace function public.tier_pct(months int)
returns int language sql immutable set search_path = '' as $$
  select case when months >= 36 then 18 when months >= 18 then 12 when months >= 6 then 7 else 0 end;
$$;

create or replace function public.tier_name(months int)
returns text language sql immutable set search_path = '' as $$
  select case when months >= 36 then 'Platino' when months >= 18 then 'Oro' when months >= 6 then 'Titanio' else 'Acero' end;
$$;

create or replace function public.months_since(t timestamptz)
returns int language sql stable set search_path = '' as $$
  select (extract(year from age(now(), t)) * 12 + extract(month from age(now(), t)))::int;
$$;

-- Compras concretadas (pagadas o entregadas) de un cliente.
create or replace function public.purchases_of(uid uuid)
returns int language sql stable security definer set search_path = '' as $$
  select count(*)::int from public.orders where user_id = uid and status in ('pagado', 'entregado');
$$;

-- Presupuesto del carrito: subtotal, mejor descuento (nivel o cupón, no se suman) y total.
create or replace function public.quote_cart(product_ids text[], promo_code text default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  v_subtotal numeric(10, 2);
  v_count int;
  v_months int := 0;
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
    select public.months_since(member_since) into v_months from public.profiles where id = uid;
    v_tier_pct := public.tier_pct(coalesce(v_months, 0));
  end if;

  if nullif(trim(promo_code), '') is not null then
    select * into v_promo from public.promos where code = upper(trim(promo_code));
    if v_promo.code is null or not v_promo.active then
      v_promo_error := 'Ese cupón no existe o ya venció.';
      v_promo := null;
    elsif v_promo.first_purchase_only and uid is not null and public.purchases_of(uid) > 0 then
      v_promo_error := 'Ese cupón es solo para la primera compra.';
      v_promo := null;
    end if;
  end if;

  v_pct := greatest(v_tier_pct, coalesce(v_promo.percent, 0));
  v_source := case
    when v_pct = 0 then null
    when v_promo.code is not null and v_promo.percent >= v_tier_pct then 'Cupón ' || v_promo.code
    else 'Nivel ' || public.tier_name(v_months)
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

-- Registra el pedido (con o sin cuenta) y devuelve el número para mandar por WhatsApp.
create or replace function public.place_order(product_ids text[], promo_code text default null)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  q jsonb := public.quote_cart(product_ids, promo_code);
  v_id bigint;
begin
  insert into public.orders (user_id, promo_code, discount_source, discount_pct, subtotal, total)
  values (
    (select auth.uid()),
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

-- Clientes para el panel, con nivel y compras. Solo admin.
create or replace function public.admin_customers()
returns table (id uuid, email text, name text, is_admin boolean, member_since timestamptz, months int, purchases int)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'Solo administradores.';
  end if;
  return query
    select p.id, p.email, p.name, p.is_admin, p.member_since,
           public.months_since(p.member_since), public.purchases_of(p.id)
    from public.profiles p
    order by p.created_at desc;
end;
$$;

-- Permisos de ejecución: nada para public por defecto.
revoke execute on function public.is_admin, public.handle_new_user, public.protect_profile, public.sync_admin_email,
  public.purchases_of, public.quote_cart, public.place_order, public.admin_customers from public, anon, authenticated;
grant execute on function public.is_admin to anon, authenticated;
grant execute on function public.quote_cart, public.place_order to anon, authenticated;
grant execute on function public.admin_customers to authenticated;
