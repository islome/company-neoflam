-- Payme (Merchant API). Payme calls /api/payme to check an order, create a payment, confirm it and cancel it.
-- Each Payme transaction is kept here exactly as Payme expects it back (times in milliseconds, amount in tiyin).
-- state: 1 created (waiting for the customer), 2 paid, -1 cancelled before payment, -2 cancelled after payment (refund).

create table if not exists public.neoflam_payme_transactions (
  id            uuid primary key default gen_random_uuid(),
  payme_id      text not null unique check (char_length(payme_id) between 1 and 64),
  order_id      uuid not null references public.neoflam_orders (id) on delete restrict,
  amount        bigint not null check (amount > 0),
  state         smallint not null default 1 check (state in (1, 2, -1, -2)),
  reason        smallint,
  payme_time    bigint not null,             -- when Payme created it on their side
  create_time   bigint not null,             -- when we accepted it
  perform_time  bigint not null default 0,
  cancel_time   bigint not null default 0,
  created_at    timestamptz not null default now()
);

-- One order can't have two payments waiting, or two that went through.
create unique index if not exists neoflam_payme_one_open_per_order
  on public.neoflam_payme_transactions (order_id) where state in (1, 2);
create index if not exists neoflam_payme_time_idx on public.neoflam_payme_transactions (payme_time);

alter table public.neoflam_payme_transactions enable row level security;
-- No policies on purpose: only the server (service role) reads and writes payments.
revoke all on table public.neoflam_payme_transactions from anon, authenticated;
