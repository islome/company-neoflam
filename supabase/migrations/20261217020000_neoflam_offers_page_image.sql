-- Photo for the offer's card on the offers page (shown 3:4). Falls back to banner_image when empty;
-- the home page banner keeps using banner_image.
alter table public.neoflam_offers add column if not exists page_image text;
