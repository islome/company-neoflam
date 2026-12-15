-- Blue and brown join the colour options (EDGE and stainless-steel ranges from the Neoflam API).
alter table public.products drop constraint if exists products_colors_check;
alter table public.products add constraint products_colors_check
  check (colors <@ array['cream', 'white', 'yellow', 'pink', 'red', 'blue', 'brown', 'black', 'clear', 'multi']::text[]);
