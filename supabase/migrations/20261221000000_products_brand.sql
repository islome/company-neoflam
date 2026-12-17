-- Brand: the maker (Neoflam for nearly everything). Separate from `collection`, the series within the brand
-- (FIKA, Bien, Classic...). The products page filters by both. Edited in the Studio.
alter table public.products
  add column if not exists brand text not null default 'Neoflam';

alter table public.products
  drop constraint if exists products_brand_length,
  add constraint products_brand_length check (char_length(brand) between 1 and 40);

comment on column public.products.brand is 'Maker of the product, e.g. Neoflam. The series is in collection.';
