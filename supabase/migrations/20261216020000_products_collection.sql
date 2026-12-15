-- The collection (series) a product belongs to, e.g. "FIKA", "Bien", "Perfect Seal".
-- Filled by scripts/import-products.mjs from the API's "Series" spec; null for products outside a collection.
alter table public.products add column if not exists collection text;
create index if not exists products_collection_idx on public.products (collection);
