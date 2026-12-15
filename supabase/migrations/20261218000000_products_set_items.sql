-- Sets: a product that is a set (such as "FIKA 6 set") lists the products it contains, by slug.
-- Each of those products' pages then shows a card for the set (price, saving against buying the
-- pieces separately, gift). Edited in the Studio; the API import leaves it alone.
alter table public.products
  add column if not exists set_items text[] not null default '{}';

alter table public.products
  drop constraint if exists products_set_items_size,
  add constraint products_set_items_size check (cardinality(set_items) <= 20);

comment on column public.products.set_items is
  'Slugs of the products this set contains. Empty for products that are not sets.';

-- FIKA 6 set: omelette pan 15 cm, frying pans 24 and 26 cm, milk pan, deep casserole, casserole 3.8 L.
update public.products
  set set_items = array['ek-fi-q15-7', 'ek-fi-f24-10', 'ek-fi-f26-11', 'ek-fg-m16-13', 'ek-fg-d22-17', 'ek-fg-c24-15']
  where slug = 'fika-6-set';
