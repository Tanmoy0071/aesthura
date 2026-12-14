-- When the customer was emailed their order number and their tracking number. Empty: not sent.
alter table public.orders add column order_emailed_at timestamptz;
alter table public.shipments add column tracking_emailed_at timestamptz;
notify pgrst, 'reload schema';
