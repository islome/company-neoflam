-- "My orders" on the profile page (/[lang]/account).
-- There are no accounts yet, so an order is tied to the browser that placed it: the same anonymous
-- device id (made in src/lib/shop-store.ts) that already keys the saved bag and favourites.
-- Older orders, placed before this column, are still found through the customer their device's bag
-- and favourites were linked to (see src/app/[lang]/account/actions.ts).
alter table public.neoflam_orders add column if not exists device_id uuid;

create index if not exists neoflam_orders_device_idx on public.neoflam_orders (device_id, created_at desc)
  where device_id is not null;
