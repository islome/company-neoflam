-- Optional round sticker (transparent PNG/WebP) shown in the top-right corner of product cards in the offer,
-- e.g. a "1+1" New Year sticker. Without one, cards show the plain "Sovg‘a bilan" / "−15%" badge.
alter table public.neoflam_offers add column if not exists badge_image text;
