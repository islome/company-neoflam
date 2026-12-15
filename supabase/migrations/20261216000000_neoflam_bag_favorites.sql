-- Saved bags and favourites.
--
-- There are no customer accounts yet, so each browser gets a random anonymous id (device_id, made in
-- src/lib/shop-store.ts). The browser keeps working from localStorage and mirrors its bag and favourites
-- here a moment after every change. When that browser places an order, its rows get the customer_id,
-- so they can move to a real account later.
--
-- Server-only, like the order tables: RLS on, no policies, no access for the public API roles.

create table if not exists public.neoflam_bag_items (
  id             uuid primary key default gen_random_uuid(),
  device_id      uuid not null,
  customer_id    uuid references public.neoflam_customers (id) on delete set null,
  product_slug   text not null,
  variant_index  integer,
  color          text,
  qty            integer not null check (qty between 1 and 10),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  -- One line per product, size and colour, as in the bag (a missing size or colour counts as a value).
  constraint neoflam_bag_items_line unique nulls not distinct (device_id, product_slug, variant_index, color)
);

create index if not exists neoflam_bag_items_customer_idx on public.neoflam_bag_items (customer_id);

create trigger neoflam_bag_items_touch
  before update on public.neoflam_bag_items
  for each row execute function public.neoflam_touch_updated_at();

create table if not exists public.neoflam_favorites (
  id             uuid primary key default gen_random_uuid(),
  device_id      uuid not null,
  customer_id    uuid references public.neoflam_customers (id) on delete set null,
  product_slug   text not null,
  created_at     timestamptz not null default now(),
  constraint neoflam_favorites_one unique (device_id, product_slug)
);

create index if not exists neoflam_favorites_customer_idx on public.neoflam_favorites (customer_id);

-- Make the stored bag and favourites of one browser match what it sent, in one transaction.
-- p_bag: [{"slug": text, "variant": int|null, "color": text|null, "qty": int}], p_favorites: [text]
create or replace function public.neoflam_sync_shop(p_device uuid, p_bag jsonb, p_favorites jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  delete from public.neoflam_bag_items b
  where b.device_id = p_device
    and not exists (
      select 1
      from jsonb_to_recordset(p_bag) as x(slug text, variant integer, color text, qty integer)
      where x.slug = b.product_slug
        and x.variant is not distinct from b.variant_index
        and x.color is not distinct from b.color
    );

  insert into public.neoflam_bag_items (device_id, product_slug, variant_index, color, qty)
  select p_device, x.slug, x.variant, x.color, x.qty
  from jsonb_to_recordset(p_bag) as x(slug text, variant integer, color text, qty integer)
  on conflict on constraint neoflam_bag_items_line
  do update set qty = excluded.qty
  where public.neoflam_bag_items.qty is distinct from excluded.qty;

  delete from public.neoflam_favorites f
  where f.device_id = p_device
    and f.product_slug not in (select jsonb_array_elements_text(p_favorites));

  insert into public.neoflam_favorites (device_id, product_slug)
  select p_device, s from jsonb_array_elements_text(p_favorites) as s
  on conflict on constraint neoflam_favorites_one do nothing;
end;
$$;

alter table public.neoflam_bag_items enable row level security;
alter table public.neoflam_favorites enable row level security;

revoke all on table public.neoflam_bag_items, public.neoflam_favorites from anon, authenticated;
revoke execute on function public.neoflam_sync_shop(uuid, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.neoflam_sync_shop(uuid, jsonb, jsonb) to service_role;
