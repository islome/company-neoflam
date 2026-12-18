-- Before taking online payments:
--  * in_stock: staff switch a product off when it sells out; the shop then shows "Out of stock" and the
--    checkout refuses it (the product stays visible, unlike is_active).
--  * Fiscal receipt details per product. Online payments in Uzbekistan come with a fiscal receipt, and the
--    payment provider needs each product's MXIK (IKPU) code from tasnif.soliq.uz, its package code and VAT rate.
--    Filled in the Studio; used once a payment provider is connected.

alter table public.products
  add column if not exists in_stock boolean not null default true,
  add column if not exists mxik_code text check (mxik_code ~ '^[0-9]{17}$'),
  add column if not exists package_code text check (package_code ~ '^[0-9]{1,20}$'),
  add column if not exists vat_percent integer check (vat_percent between 0 and 100);

comment on column public.products.in_stock is 'false = sold out: shown as out of stock, cannot be ordered.';
comment on column public.products.mxik_code is 'MXIK (IKPU) code from tasnif.soliq.uz, 17 digits, for fiscal receipts.';
comment on column public.products.package_code is 'Package (unit) code that goes with the MXIK code on fiscal receipts.';
comment on column public.products.vat_percent is 'VAT rate in % for fiscal receipts (e.g. 12), null until set.';
