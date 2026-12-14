-- Cookware type: pots, frying pans or deep pans. Set in the Studio for cookware products.
-- Drives the "Turi" filter on the products page and the three category cards on the home page.
-- null for products that are none of these (storage, tableware, gadgets).
alter table public.products add column if not exists product_type text
  check (product_type in ('pots', 'pans', 'deep'));
