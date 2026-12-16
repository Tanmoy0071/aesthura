Migrations applied to the Supabase project "aesthura" (dvktipwxusilbgdjspyu):
- store_schema: tables, row level security, create_order, mark_order_paid, profile trigger, catalog seed
- fix_mark_order_paid_ambiguity: column/variable clash fix in mark_order_paid
They are already live; this folder is a record. View them in the dashboard under Database > Migrations.
- order_status_cod_confirmed, then cod_advance_and_payment_details (2026-12-08): ₹0 test products, COD with a ₹200 advance, detailed payment records
- shipping_setting (2026-12-09): shipping on/off switch used by /admin/settings and create_order
- idempotent_checkout (2026-12-09): pressing Pay again reuses the same order
- vichare_booking_and_tracking (2026-12-09): booking lock and tracking details on shipments
- shipment_courier_tracking_no (2026-12-10): the courier's tracking number next to Vichare's own number
- test_cod_advance (2026-12-10): per-product COD advance for test products (admins only)
- guest_orders (2026-12-14): place_order prices every order, with or without an account; create_order calls it (no copy of the SQL here)
- cod_charge_free_shipping (2026-12-14): COD is a Rs 99 charge online plus the full price on delivery; shipping is free on every order
- customer_emails (2026-12-15): when the order and tracking emails were sent
- product_images_gallery (2026-12-16): any number of product photos (images), replacing front/back
- product_size_chart (2026-12-16): size chart per product, shown from the look panel
