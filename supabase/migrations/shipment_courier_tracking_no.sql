-- Applied 2026-12-10 to project aesthura.
-- awb holds Vichare's own number; tracking_no is the courier's (Xpressbees, Delhivery) number that customers can track
alter table public.shipments add column if not exists tracking_no text;
update public.shipments set tracking_no = raw->>'trackingNo'
  where tracking_no is null and awb is not null and coalesce(raw->>'trackingNo', '') <> '';
notify pgrst, 'reload schema';
