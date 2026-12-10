-- Applied 2026-12-10 to project aesthura.
-- A product can carry its own COD advance (cod_advance_paise), for test products only; empty means the normal Rs 200.
-- The checkout server action lets only admins buy a product that has one.
alter table public.products add column if not exists cod_advance_paise integer check (cod_advance_paise > 0);

CREATE OR REPLACE FUNCTION public.create_order(p_items jsonb, p_shipping_address uuid, p_billing_address uuid, p_payment_mode text DEFAULT 'online'::text, p_checkout_key text DEFAULT NULL::text)
 RETURNS TABLE(order_id uuid, order_number bigint, total_paise integer, pay_now_paise integer, payment_mode text, status order_status, razorpay_order_id text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
#variable_conflict use_column
declare
  v_uid uuid := auth.uid();
  v_ship public.addresses; v_bill public.addresses; v_ship_j jsonb; v_bill_j jsonb;
  v_sub integer := 0; v_fee integer; v_total integer; v_now integer; v_mode text; v_hash text; v_adv integer;
  it jsonb; v record; v_qty integer; o public.orders;
begin
  if v_uid is null then raise exception 'not signed in' using errcode = '28000'; end if;
  if p_payment_mode is null or p_payment_mode not in ('online', 'cod') then raise exception 'bad payment mode'; end if;
  if char_length(p_checkout_key) > 100 then raise exception 'bad checkout key'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 or jsonb_array_length(p_items) > 20 then
    raise exception 'cart is empty or too large';
  end if;
  select md5(string_agg((x ->> 'variant_id') || ':' || (x ->> 'qty'), ',' order by x ->> 'variant_id', x ->> 'qty')) into v_hash from jsonb_array_elements(p_items) x;

  if p_checkout_key is not null then
    -- requests for the same checkout wait for each other
    perform pg_advisory_xact_lock(hashtextextended(v_uid::text || p_checkout_key, 0));
    -- this bag is already paid for: hand back that order before looking at stock or prices
    select * into o from public.orders where user_id = v_uid and checkout_key = p_checkout_key and items_hash = v_hash
      and status in ('paid', 'cod_confirmed', 'fulfilled') and created_at > now() - interval '24 hours' order by created_at desc limit 1;
    if o.id is not null then
      return query select o.id, o.number, o.total_paise, o.pay_now_paise, o.payment_mode, o.status, o.razorpay_order_id; return;
    end if;
  end if;

  select * into v_ship from public.addresses where id = p_shipping_address and user_id = v_uid;
  select * into v_bill from public.addresses where id = p_billing_address and user_id = v_uid;
  if v_ship.id is null or v_bill.id is null then raise exception 'address not found'; end if;
  v_ship_j := to_jsonb(v_ship) - 'user_id' - 'is_default' - 'created_at';
  v_bill_j := to_jsonb(v_bill) - 'user_id' - 'is_default' - 'created_at';

  for it in select * from jsonb_array_elements(p_items) loop
    v_qty := (it ->> 'qty')::integer;
    if v_qty is null or v_qty < 1 or v_qty > 20 then raise exception 'bad quantity'; end if;
    select va.id, va.size, va.stock, pr.id as pid, pr.name, pr.price_paise, pr.cod_advance_paise into v
      from public.variants va join public.products pr on pr.id = va.product_id
      where va.id = (it ->> 'variant_id')::uuid and pr.active;
    if v.id is null then raise exception 'item not found'; end if;
    if v.stock < v_qty then raise exception 'only % left of % size %', v.stock, v.name, v.size; end if;
    v_sub := v_sub + v.price_paise * v_qty;
    if v.cod_advance_paise is not null then v_adv := least(coalesce(v_adv, v.cod_advance_paise), v.cod_advance_paise); end if;
  end loop;
  v_adv := coalesce(v_adv, 20000);  -- Rs 200 unless a test product says otherwise

  select case when s.shipping_enabled and v_sub > 0 and v_sub < s.free_shipping_from_paise then s.shipping_fee_paise else 0 end
    into strict v_fee from public.store_settings s;
  v_total := v_sub + v_fee;
  v_mode := case when v_total = 0 then 'free' else p_payment_mode end;
  if v_mode = 'cod' and v_total <= v_adv then raise exception 'cod needs an order above %', v_adv / 100; end if;
  v_now := case v_mode when 'cod' then v_adv else v_total end;           -- COD: the advance now, the rest on delivery

  if p_checkout_key is not null then
    -- same bag, addresses, payment choice and price, not paid yet: use that order again
    select * into o from public.orders where user_id = v_uid and checkout_key = p_checkout_key and items_hash = v_hash
      and status in ('pending', 'failed') and payment_mode = v_mode and subtotal_paise = v_sub and shipping_paise = v_fee and pay_now_paise = v_now
      and shipping_address = v_ship_j and billing_address = v_bill_j and created_at > now() - interval '24 hours' order by created_at desc limit 1;
  end if;
  if o.id is null then
    insert into public.orders (user_id, subtotal_paise, shipping_paise, total_paise, billing_address, shipping_address, payment_mode, pay_now_paise, customer_email, checkout_key, items_hash)
    values (v_uid, v_sub, v_fee, v_total, v_bill_j, v_ship_j, v_mode, v_now, (select u.email from auth.users u where u.id = v_uid), p_checkout_key, v_hash)
    returning * into o;
    insert into public.order_items (order_id, variant_id, product_id, name, size, unit_price_paise, qty)
    select o.id, va.id, pr.id, pr.name, va.size, pr.price_paise, (x ->> 'qty')::integer
    from jsonb_array_elements(p_items) x
    join public.variants va on va.id = (x ->> 'variant_id')::uuid
    join public.products pr on pr.id = va.product_id;
  end if;
  return query select o.id, o.number, o.total_paise, o.pay_now_paise, o.payment_mode, o.status, o.razorpay_order_id;
end $function$;

notify pgrst, 'reload schema';
