-- Applied 2026-12-09 to project aesthura.
-- One row of store settings, switched in /admin/settings. Shipping starts off.
create table public.store_settings (
  id boolean primary key default true check (id),
  shipping_enabled boolean not null default false,
  shipping_fee_paise integer not null default 7900 check (shipping_fee_paise >= 0),
  free_shipping_from_paise integer not null default 99900 check (free_shipping_from_paise >= 0),
  updated_at timestamptz not null default now(),
  updated_by text
);
insert into public.store_settings default values;
alter table public.store_settings enable row level security;
revoke all on public.store_settings from anon, authenticated;
grant select (id, shipping_enabled, shipping_fee_paise, free_shipping_from_paise) on public.store_settings to anon, authenticated;
grant select, update on public.store_settings to service_role;
create policy "store settings: public read" on public.store_settings for select to anon, authenticated using (true);

-- create_order reads the fee from the settings instead of a fixed rule
do $do$
declare
  def text := pg_get_functiondef('public.create_order(jsonb,uuid,uuid,text)'::regprocedure);
  old_line text := 'v_fee := case when v_sub = 0 or v_sub >= 99900 then 0 else 7900 end;   -- free shipping from Rs 999';
begin
  if position(old_line in def) = 0 then raise exception 'shipping line not found'; end if;
  execute replace(def, old_line, 'select case when s.shipping_enabled and v_sub > 0 and v_sub < s.free_shipping_from_paise then s.shipping_fee_paise else 0 end
    into strict v_fee from public.store_settings s;');
end $do$;
notify pgrst, 'reload schema';
