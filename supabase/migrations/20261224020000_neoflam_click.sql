-- Click (SHOP API). Click calls /api/click twice per payment: Prepare (can this order be paid?) and
-- Complete (the money was taken, or the payment failed). Each Click payment is kept here.
-- id is our "merchant_prepare_id" / "merchant_confirm_id". amount is in tiyin.
-- state: 0 prepared (customer is paying), 1 completed (paid), -1 cancelled or failed.
-- receipt: what happened to the fiscal receipt sent to Click after payment ("sent", or why not).

create table if not exists public.neoflam_click_transactions (
  id              bigint generated always as identity primary key,
  click_trans_id  bigint not null unique,
  click_paydoc_id bigint not null,
  order_id        uuid not null references public.neoflam_orders (id) on delete restrict,
  amount          bigint not null check (amount > 0),
  state           smallint not null default 0 check (state in (0, 1, -1)),
  receipt         text,
  created_at      timestamptz not null default now(),
  completed_at    timestamptz
);

-- An order is paid once.
create unique index if not exists neoflam_click_one_paid_per_order
  on public.neoflam_click_transactions (order_id) where state = 1;
create index if not exists neoflam_click_order_idx on public.neoflam_click_transactions (order_id, state);

alter table public.neoflam_click_transactions enable row level security;
-- No policies on purpose: only the server (service role) reads and writes payments.
revoke all on table public.neoflam_click_transactions from anon, authenticated;
