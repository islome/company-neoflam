-- Heading for the offer's card on the offers page (e.g. "Buy one and get a New Year gift from us").
-- Empty: gift offers use a general "buy, get the gift free" heading, other offers use title_*.
alter table public.neoflam_offers
  add column if not exists page_title_uz text,
  add column if not exists page_title_ru text,
  add column if not exists page_title_en text;
