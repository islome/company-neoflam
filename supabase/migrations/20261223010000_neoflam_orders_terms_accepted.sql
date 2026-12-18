-- The checkout asks the customer to accept the public offer and the personal data policy (both on neoflam.uz).
-- The moment they did is kept with the order as a record of their consent.
alter table public.neoflam_orders add column if not exists terms_accepted_at timestamptz;
comment on column public.neoflam_orders.terms_accepted_at is 'When the customer ticked "I accept the public offer and the personal data policy" at checkout.';
