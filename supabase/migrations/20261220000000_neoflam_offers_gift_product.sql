-- A gift can be a real catalog product: gift_product_slug names it, so the gift links to its own page
-- (photos, details) from the product page, the offers page, the bag and checkout. Null for a gift that
-- is not sold on its own.
alter table public.neoflam_offers
  add column if not exists gift_product_slug text;

comment on column public.neoflam_offers.gift_product_slug is
  'kind gift: slug of the products row the gift is, so customers can open it. Null when it is not a catalog product.';

-- FIKA 6 set: the gift is the "Silicone Set" product (was named "Silikon nabor").
update public.neoflam_offers
  set gift_product_slug = 'silicone-set',
      gift_name_uz = 'Silicone Set',
      gift_name_ru = 'Silicone Set',
      gift_name_en = 'Silicone Set',
      title_uz = 'FIKA 6 talik nabor + Silicone Set sovg‘a',
      title_ru = 'Набор FIKA из 6 предметов + Silicone Set в подарок',
      title_en = 'FIKA 6-piece set + a Silicone Set as a gift',
      page_title_uz = 'Naborni xarid qiling — Silicone Set bizdan sovg‘a!',
      page_title_ru = 'Купите набор — Silicone Set от нас в подарок!',
      page_title_en = 'Buy the set and get a Silicone Set from us as a gift!',
      text_uz = 'Yangi yil munosabati bilan FIKA 6 talik nabor xarid qilganlarga Silicone Set sovg‘a qilinadi.',
      text_ru = 'К Новому году при покупке набора FIKA из 6 предметов — Silicone Set в подарок.',
      text_en = 'For the New Year, every FIKA 6-piece set comes with a Silicone Set as a gift.'
  where slug = 'fika-6-silicone-gift';
