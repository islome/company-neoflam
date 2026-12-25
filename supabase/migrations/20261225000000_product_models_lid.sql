-- A lid uploaded in the Studio for a product's 3D model (null: none). `url` / `storage_path` then hold the model with
-- the lid already on it; the separate files are kept here so the lid can be changed or removed later:
-- { "name": "glass_lid.glb", "path": "<slug>/<stamp>-lid.glb", "base": "<slug>/<stamp>-base.glb",
--   "baseLidAnimation": null, "placement": { "size": 100, "up": 0, ... },   (paths in the `models` bucket)
--   "sizeCm": 24, "price": 150000 }   (price in so'm, on top of the product's; null: included in the product's price)
alter table public.product_models add column if not exists lid jsonb
  check (lid is null or jsonb_typeof(lid) = 'object');
