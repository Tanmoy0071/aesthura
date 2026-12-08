-- Applied 2026-12-08 to project aesthura.
-- Rs 0 test products
alter table public.products drop constraint products_price_paise_check, add constraint products_price_paise_check check (price_paise >= 0);
alter table public.orders drop constraint orders_total_paise_check, add constraint orders_total_paise_check check (total_paise >= 0);
alter table public.order_items drop constraint order_items_unit_price_paise_check, add constraint order_items_unit_price_paise_check check (unit_price_paise >= 0);

-- how an order is paid, what is due online now, and what has been received
alter table public.orders
  add column payment_mode text not null default 'online' check (payment_mode in ('online', 'cod', 'free')),
  add column pay_now_paise integer not null default 0 check (pay_now_paise >= 0),
  add column paid_paise integer not null default 0 check (paid_paise >= 0),
  add column cod_collected_at timestamptz,
  add column customer_email text,
  add column is_test boolean not null default false;
update public.orders o set pay_now_paise = total_paise,
  paid_paise = case when status in ('paid', 'fulfilled') then total_paise else 0 end,
  customer_email = (select u.email from auth.users u where u.id = o.user_id);

-- one row per payment attempt, plus one for cash collected on delivery
alter table public.payments
  alter column razorpay_payment_id drop not null,
  add column kind text not null default 'full' check (kind in ('full', 'advance', 'balance', 'free')),
  add column method_detail text,
  add column fee_paise integer,
  add column tax_paise integer,
  add column refunded_paise integer not null default 0,
  add column email text,
  add column contact text,
  add column bank_reference text,
  add column error text,
  add column recorded_by text,
  add column paid_at timestamptz,
  add column updated_at timestamptz not null default now();
create unique index payments_one_offline_per_order on public.payments (order_id, kind) where kind in ('balance', 'free');
create index if not exists payments_order_id_idx on public.payments (order_id);

-- saves a Razorpay payment (any status) with its details; running it again refreshes the row
create function public.record_payment(p_order_id uuid, p_kind text, p_raw jsonb)
returns void language plpgsql security definer set search_path to '' as $$
begin
  insert into public.payments as t (order_id, razorpay_payment_id, kind, status, method, method_detail, amount_paise, fee_paise, tax_paise,
    refunded_paise, email, contact, bank_reference, error, raw, paid_at)
  values (p_order_id, p_raw ->> 'id', p_kind, p_raw ->> 'status', p_raw ->> 'method',
    case p_raw ->> 'method'
      when 'upi' then coalesce(p_raw ->> 'vpa', p_raw -> 'upi' ->> 'vpa')
      when 'card' then nullif(concat_ws(' ', p_raw -> 'card' ->> 'network', p_raw -> 'card' ->> 'type', 'ending ' || (p_raw -> 'card' ->> 'last4'), p_raw -> 'card' ->> 'issuer'), '')
      when 'netbanking' then p_raw ->> 'bank'
      when 'wallet' then p_raw ->> 'wallet'
    end,
    (p_raw ->> 'amount')::integer, (p_raw ->> 'fee')::integer, (p_raw ->> 'tax')::integer,
    coalesce((p_raw ->> 'amount_refunded')::integer, 0), p_raw ->> 'email', p_raw ->> 'contact',
    coalesce(p_raw -> 'acquirer_data' ->> 'rrn', p_raw -> 'acquirer_data' ->> 'bank_transaction_id', p_raw -> 'acquirer_data' ->> 'upi_transaction_id',
      p_raw -> 'acquirer_data' ->> 'transaction_id', p_raw -> 'acquirer_data' ->> 'auth_code'),
    p_raw ->> 'error_description', p_raw, to_timestamp((p_raw ->> 'created_at')::double precision))
  on conflict (razorpay_payment_id) do update set status = excluded.status, method = excluded.method, method_detail = excluded.method_detail,
    fee_paise = excluded.fee_paise, tax_paise = excluded.tax_paise, refunded_paise = excluded.refunded_paise, email = excluded.email,
    contact = excluded.contact, bank_reference = excluded.bank_reference, error = excluded.error, raw = excluded.raw, updated_at = now()
  where t.order_id = excluded.order_id;
end $$;

-- stock down and a shipment row, once per confirmed order
create function public.confirm_order_items(p_order_id uuid)
returns void language plpgsql security definer set search_path to '' as $$
begin
  update public.variants va set stock = greatest(0, va.stock - oi.qty)
    from public.order_items oi where oi.order_id = p_order_id and oi.variant_id = va.id;
  insert into public.shipments (order_id) values (p_order_id) on conflict (order_id) do nothing;
end $$;

create or replace function public.mark_order_paid(p_razorpay_order_id text, p_payment_id text, p_amount_paise integer, p_method text, p_raw jsonb)
returns table(order_id uuid, newly_paid boolean) language plpgsql security definer set search_path to '' as $$
#variable_conflict use_column
declare o public.orders;
begin
  select * into o from public.orders where razorpay_order_id = p_razorpay_order_id for update;
  if o.id is null then raise exception 'order not found'; end if;
  perform public.record_payment(o.id, case when o.payment_mode = 'cod' then 'advance' else 'full' end, p_raw);
  if o.status in ('paid', 'cod_confirmed', 'fulfilled', 'refunded') then return query select o.id, false; return; end if;
  if p_amount_paise <> o.pay_now_paise then raise exception 'amount mismatch'; end if;
  update public.orders set status = (case when o.payment_mode = 'cod' then 'cod_confirmed' else 'paid' end)::public.order_status,
    paid_paise = p_amount_paise, razorpay_payment_id = p_payment_id, paid_at = now(), updated_at = now() where id = o.id;
  perform public.confirm_order_items(o.id);
  return query select o.id, true;
end $$;

-- Rs 0 order: nothing to charge, recorded so it shows up like any other
create function public.confirm_free_order(p_order_id uuid, p_by text)
returns void language plpgsql security definer set search_path to '' as $$
declare o public.orders;
begin
  select * into o from public.orders where id = p_order_id for update;
  if o.id is null or o.payment_mode <> 'free' or o.total_paise <> 0 then raise exception 'not a free order'; end if;
  if o.status <> 'pending' then return; end if;
  insert into public.payments (order_id, kind, status, method, amount_paise, email, recorded_by, paid_at)
  values (o.id, 'free', 'captured', 'free', 0, o.customer_email, p_by, now());
  update public.orders set status = 'paid', is_test = true, paid_at = now(), updated_at = now() where id = o.id;
  perform public.confirm_order_items(o.id);
end $$;

-- the rest of a COD order, received at the door
create function public.collect_cod_balance(p_order_id uuid, p_method text, p_reference text, p_by text)
returns void language plpgsql security definer set search_path to '' as $$
declare o public.orders;
begin
  if p_method not in ('cash', 'upi', 'card') then raise exception 'bad method'; end if;
  select * into o from public.orders where id = p_order_id for update;
  if o.id is null or o.payment_mode <> 'cod' or o.status <> 'cod_confirmed' then raise exception 'no COD balance to collect'; end if;
  insert into public.payments (order_id, kind, status, method, method_detail, amount_paise, email, contact, bank_reference, recorded_by, paid_at)
  values (o.id, 'balance', 'captured', p_method, 'Collected on delivery', o.total_paise - o.paid_paise, o.customer_email,
    o.shipping_address ->> 'phone', nullif(p_reference, ''), p_by, now());
  update public.orders set status = 'fulfilled', paid_paise = total_paise, cod_collected_at = now(), updated_at = now() where id = o.id;
  update public.shipments set status = 'delivered', updated_at = now() where order_id = o.id;
end $$;

drop function public.create_order(jsonb, uuid, uuid);
create function public.create_order(p_items jsonb, p_shipping_address uuid, p_billing_address uuid, p_payment_mode text default 'online')
returns table(order_id uuid, order_number bigint, total_paise integer, pay_now_paise integer, payment_mode text)
language plpgsql security definer set search_path to '' as $$
#variable_conflict use_column
declare
  v_uid uuid := auth.uid();
  v_ship public.addresses; v_bill public.addresses;
  v_sub integer := 0; v_fee integer; v_total integer; v_now integer; v_mode text; v_order uuid; v_num bigint;
  it jsonb; v record; v_qty integer;
begin
  if v_uid is null then raise exception 'not signed in' using errcode = '28000'; end if;
  if p_payment_mode is null or p_payment_mode not in ('online', 'cod') then raise exception 'bad payment mode'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 or jsonb_array_length(p_items) > 20 then
    raise exception 'cart is empty or too large';
  end if;
  select * into v_ship from public.addresses where id = p_shipping_address and user_id = v_uid;
  select * into v_bill from public.addresses where id = p_billing_address and user_id = v_uid;
  if v_ship.id is null or v_bill.id is null then raise exception 'address not found'; end if;

  for it in select * from jsonb_array_elements(p_items) loop
    v_qty := (it ->> 'qty')::integer;
    if v_qty is null or v_qty < 1 or v_qty > 20 then raise exception 'bad quantity'; end if;
    select va.id, va.size, va.stock, pr.id as pid, pr.name, pr.price_paise into v
      from public.variants va join public.products pr on pr.id = va.product_id
      where va.id = (it ->> 'variant_id')::uuid and pr.active;
    if v.id is null then raise exception 'item not found'; end if;
    if v.stock < v_qty then raise exception 'only % left of % size %', v.stock, v.name, v.size; end if;
    v_sub := v_sub + v.price_paise * v_qty;
  end loop;

  v_fee := case when v_sub = 0 or v_sub >= 99900 then 0 else 7900 end;   -- free shipping from Rs 999
  v_total := v_sub + v_fee;
  v_mode := case when v_total = 0 then 'free' else p_payment_mode end;
  if v_mode = 'cod' and v_total <= 20000 then raise exception 'cod needs an order above 200'; end if;
  v_now := case v_mode when 'cod' then 20000 else v_total end;           -- COD: Rs 200 now, the rest on delivery
  insert into public.orders (user_id, subtotal_paise, shipping_paise, total_paise, billing_address, shipping_address, payment_mode, pay_now_paise, customer_email)
  values (v_uid, v_sub, v_fee, v_total,
          to_jsonb(v_bill) - 'user_id' - 'is_default' - 'created_at',
          to_jsonb(v_ship) - 'user_id' - 'is_default' - 'created_at',
          v_mode, v_now, (select u.email from auth.users u where u.id = v_uid))
  returning id, number into v_order, v_num;

  insert into public.order_items (order_id, variant_id, product_id, name, size, unit_price_paise, qty)
  select v_order, va.id, pr.id, pr.name, va.size, pr.price_paise, (x ->> 'qty')::integer
  from jsonb_array_elements(p_items) x
  join public.variants va on va.id = (x ->> 'variant_id')::uuid
  join public.products pr on pr.id = va.product_id;

  return query select v_order, v_num, v_total, v_now, v_mode;
end $$;

-- only the server may run the payment functions; signed-in customers may only create orders
revoke execute on function public.record_payment(uuid, text, jsonb), public.confirm_order_items(uuid), public.confirm_free_order(uuid, text),
  public.collect_cod_balance(uuid, text, text, text), public.create_order(jsonb, uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.record_payment(uuid, text, jsonb), public.confirm_free_order(uuid, text), public.collect_cod_balance(uuid, text, text, text) to service_role;
grant execute on function public.create_order(jsonb, uuid, uuid, text) to authenticated, service_role;
notify pgrst, 'reload schema';
