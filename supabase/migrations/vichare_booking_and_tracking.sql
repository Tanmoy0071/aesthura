-- Applied 2026-12-09 to project aesthura.
-- booking_started_at is the lock that stops a parcel being booked twice; tracking_* holds the latest reply from the tracking API
alter table public.shipments
  add column booking_started_at timestamptz,
  add column tracking_status text,
  add column tracking_raw jsonb,
  add column tracked_at timestamptz;
notify pgrst, 'reload schema';
