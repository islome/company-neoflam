-- Orders in the Studio (/[lang]/studio/orders): an internal staff note on each order, and a history of
-- what staff changed (status, payment, delivery fee, note), shown as the order's timeline.

alter table public.neoflam_orders
  add column if not exists staff_note text check (char_length(staff_note) <= 2000);

comment on column public.neoflam_orders.staff_note is 'Internal note for staff, never shown to the customer.';

create table if not exists public.neoflam_order_events (
  id          uuid primary key default gen_random_uuid(),
  order_id    uuid not null references public.neoflam_orders (id) on delete cascade,
  kind        text not null check (kind in ('status', 'payment', 'delivery', 'note')),
  from_value  text,
  to_value    text,
  created_at  timestamptz not null default now()
);

create index if not exists neoflam_order_events_order_idx on public.neoflam_order_events (order_id, created_at);

alter table public.neoflam_order_events enable row level security;
-- No policies on purpose: only the server (service role) reads and writes order history.
revoke all on table public.neoflam_order_events from anon, authenticated;
