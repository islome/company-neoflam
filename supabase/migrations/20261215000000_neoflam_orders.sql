-- Online orders from the checkout (/[lang]/checkout).
-- This Supabase project is shared with other apps, which already own `orders` and `users`,
-- so Neoflam's order tables are prefixed with `neoflam_`.
--
-- Only the server writes here, with the service role key (see src/app/[lang]/checkout/actions.ts).
-- RLS is on with no policies, so the public anon key can neither read nor write customer data.

-- Shared trigger: keep updated_at current on every update.
create or replace function public.neoflam_touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- One row per customer, matched by phone number (there are no accounts yet).
-- Name and email are refreshed from their latest order.
create table if not exists public.neoflam_customers (
  id          uuid primary key default gen_random_uuid(),
  phone       text not null unique check (phone ~ '^[0-9]{9}$'),  -- the 9 digits after +998
  first_name  text not null,
  last_name   text not null,
  email       text not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create trigger neoflam_customers_touch
  before update on public.neoflam_customers
  for each row execute function public.neoflam_touch_updated_at();

-- Human-friendly order numbers, starting at 100001.
create sequence if not exists public.neoflam_order_number_seq start with 100001;

create table if not exists public.neoflam_orders (
  id               uuid primary key default gen_random_uuid(),
  number           bigint not null unique default nextval('public.neoflam_order_number_seq'),
  customer_id      uuid not null references public.neoflam_customers (id) on delete restrict,
  status           text not null default 'new'
                   check (status in ('new', 'confirmed', 'ready_for_pickup', 'shipped', 'completed', 'cancelled')),
  locale           text not null check (locale in ('uz', 'ru', 'en')),

  -- Contact, copied from the checkout form at the time of ordering.
  first_name       text not null,
  last_name        text not null,
  phone            text not null check (phone ~ '^[0-9]{9}$'),
  email            text not null,

  -- Delivery: either a courier address ('ship') or a store pickup ('pickup').
  method           text not null check (method in ('ship', 'pickup')),
  region           text,
  city             text,
  street           text,
  apartment        text,
  postcode         text,
  courier_note     text,
  pickup_store     text,   -- store slug, e.g. 'tashkent-main'
  pickup_address   text,   -- the store's city and address as shown to the customer
  check (
    (method = 'ship' and region is not null and city is not null and street is not null and pickup_store is null)
    or (method = 'pickup' and pickup_store is not null)
  ),

  -- Payment. Online methods are not connected yet, so every order starts unpaid.
  payment_method   text not null check (payment_method in ('applepay', 'payme', 'click', 'cash')),
  payment_status   text not null default 'unpaid' check (payment_status in ('unpaid', 'paid', 'refunded')),

  -- Codes, as applied at checkout.
  voucher_code     text,
  voucher_uzs      integer not null default 0 check (voucher_uzs >= 0),
  promo_code       text,
  promo_percent    integer check (promo_percent between 1 and 100),
  promo_uzs        integer not null default 0 check (promo_uzs >= 0),

  -- Money, in so'm. Prices are taken from `products` on the server, never from the browser.
  subtotal_uzs     integer not null check (subtotal_uzs >= 0),
  delivery_uzs     integer check (delivery_uzs >= 0),   -- null until the delivery fee is set
  total_uzs        integer not null check (total_uzs >= 0),

  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index if not exists neoflam_orders_customer_idx on public.neoflam_orders (customer_id);
create index if not exists neoflam_orders_status_idx on public.neoflam_orders (status, created_at desc);

create trigger neoflam_orders_touch
  before update on public.neoflam_orders
  for each row execute function public.neoflam_touch_updated_at();

-- What was ordered, with the name and price copied in so later catalog edits don't change old orders.
create table if not exists public.neoflam_order_items (
  id               uuid primary key default gen_random_uuid(),
  order_id         uuid not null references public.neoflam_orders (id) on delete cascade,
  product_slug     text not null,
  product_name     text not null,
  variant_index    integer,
  variant          jsonb,   -- copy of products.variants[variant_index]: type, size, volume, code
  color            text,
  qty              integer not null check (qty between 1 and 10),
  unit_price_uzs   integer not null check (unit_price_uzs >= 0),
  line_total_uzs   integer not null check (line_total_uzs >= 0),
  created_at       timestamptz not null default now()
);

create index if not exists neoflam_order_items_order_idx on public.neoflam_order_items (order_id);

alter table public.neoflam_customers   enable row level security;
alter table public.neoflam_orders      enable row level security;
alter table public.neoflam_order_items enable row level security;
-- No policies on purpose: only the service role (server code and the Supabase dashboard) can see these rows.

-- Server-only: the public API roles get no access at all (not even to see the tables exist).
revoke all on table public.neoflam_customers, public.neoflam_orders, public.neoflam_order_items from anon, authenticated;
revoke all on sequence public.neoflam_order_number_seq from anon, authenticated;
revoke execute on function public.neoflam_touch_updated_at() from public, anon, authenticated;
