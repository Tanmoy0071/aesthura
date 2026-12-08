-- Applied 2026-12-08 to project aesthura.
alter type public.order_status add value if not exists 'cod_confirmed' after 'paid';
