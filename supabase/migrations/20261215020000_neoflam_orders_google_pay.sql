-- Google Pay joins the payment options.
alter table public.neoflam_orders drop constraint if exists neoflam_orders_payment_method_check;
alter table public.neoflam_orders add constraint neoflam_orders_payment_method_check
  check (payment_method in ('applepay', 'googlepay', 'payme', 'click', 'cash'));
