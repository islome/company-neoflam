-- Payme orders wait for the payment before staff see them as new:
--   awaiting_payment → (Payme confirms the payment) → new
--   awaiting_payment → (still unpaid 24 hours later) → cancelled
alter table public.neoflam_orders drop constraint if exists neoflam_orders_status_check;
alter table public.neoflam_orders add constraint neoflam_orders_status_check
  check (status in ('awaiting_payment', 'new', 'confirmed', 'ready_for_pickup', 'shipped', 'completed', 'cancelled'));
comment on column public.neoflam_orders.status is 'awaiting_payment: placed with Payme, not paid yet (becomes new once paid, cancelled after 24 h unpaid).';
create index if not exists neoflam_orders_awaiting_idx on public.neoflam_orders (created_at) where status = 'awaiting_payment';
