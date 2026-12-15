-- Special offers: a free gift with a product, or a percent / fixed discount, for a set period
-- (e.g. a New Year campaign). Edit rows in the Supabase table editor; the site re-reads running offers about
-- once a minute, so an offer switches on and off by itself between starts_at and ends_at (times are UTC;
-- Tashkent is UTC+5, so midnight on 1 January in Tashkent is 2026-12-31 19:00 UTC).
--
-- kind = 'gift'    → buying one of product_slugs adds gift_name_* free (one per item bought)
-- kind = 'percent' → product_slugs cost `percent` % less
-- kind = 'amount'  → product_slugs cost `amount_uzs` less (never below 0)

create table if not exists public.neoflam_offers (
  id             uuid primary key default gen_random_uuid(),
  slug           text not null unique check (slug ~ '^[a-z0-9-]+$'),
  kind           text not null check (kind in ('gift', 'percent', 'amount')),
  product_slugs  text[] not null default '{}',
  percent        integer check (percent between 1 and 90),
  amount_uzs     integer check (amount_uzs > 0),
  gift_name_uz   text,
  gift_name_ru   text,
  gift_name_en   text,
  gift_image     text,
  title_uz       text not null,
  title_ru       text not null,
  title_en       text not null,
  text_uz        text not null default '',
  text_ru        text not null default '',
  text_en        text not null default '',
  -- Wide campaign photo for the home page banner and the offers page.
  banner_image   text,
  starts_at      timestamptz,
  ends_at        timestamptz,
  is_active      boolean not null default true,
  sort_order     integer not null default 0,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint neoflam_offers_kind_fields check (
    (kind = 'gift' and gift_name_uz is not null and gift_name_ru is not null and gift_name_en is not null)
    or (kind = 'percent' and percent is not null)
    or (kind = 'amount' and amount_uzs is not null)
  ),
  constraint neoflam_offers_dates check (starts_at is null or ends_at is null or starts_at < ends_at)
);

create trigger neoflam_offers_touch
  before update on public.neoflam_offers
  for each row execute function public.neoflam_touch_updated_at();

-- Order lines remember what an offer did: the price before the discount, and free gift lines.
alter table public.neoflam_order_items
  add column if not exists offer_slug text,
  add column if not exists original_unit_price_uzs integer check (original_unit_price_uzs >= 0),
  add column if not exists is_gift boolean not null default false;

alter table public.neoflam_offers enable row level security;
revoke all on table public.neoflam_offers from anon, authenticated;
