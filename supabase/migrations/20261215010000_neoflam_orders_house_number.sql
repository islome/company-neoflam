-- Delivery address: a house number instead of a postal code. The courier note stays optional (nullable).
alter table public.neoflam_orders rename column postcode to house;

alter table public.neoflam_orders drop constraint if exists neoflam_orders_check;
alter table public.neoflam_orders add constraint neoflam_orders_delivery_check check (
  (method = 'ship' and region is not null and city is not null and street is not null and house is not null and pickup_store is null)
  or (method = 'pickup' and pickup_store is not null)
);
