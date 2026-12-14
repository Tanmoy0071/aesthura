-- COD charge and free shipping (2026-12-14).
-- COD orders pay a Rs 99 COD charge online at checkout, on top of the price, and the full price on delivery.
-- total_paise includes the charge, so the COD charge of an order is total_paise - subtotal_paise - shipping_paise.
-- products.cod_advance_paise, for test products only, now sets that product's COD charge instead of the Rs 99.
-- Shipping is free on every order; store_settings is no longer read and can be dropped later.
-- Same as the place_order of guest_orders apart from that pricing; create_order calls it and does not change.

create or replace function public.place_order(p_user_id uuid, p_email text, p_items jsonb, p_shipping jsonb, p_billing jsonb, p_payment_mode text, p_checkout_key text)
returns table(order_id uuid, order_number bigint, total_paise integer, pay_now_paise integer, payment_mode text, status public.order_status, razorpay_order_id text)
language plpgsql security definer set search_path to '' as $$
#variable_conflict use_column
declare
  v_sub integer := 0; v_total integer; v_now integer; v_mode text; v_hash text; v_cod integer;
  it jsonb; v record; v_qty integer; o public.orders;
begin
  if p_payment_mode is null or p_payment_mode not in ('online', 'cod') then raise exception 'bad payment mode'; end if;
  if char_length(p_checkout_key) > 100 then raise exception 'bad checkout key'; end if;
  if p_user_id is null and (p_checkout_key is null or p_email is null) then raise exception 'guest orders need a checkout key and an email'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 or jsonb_array_length(p_items) > 20 then
    raise exception 'cart is empty or too large';
  end if;
  select md5(string_agg((x ->> 'variant_id') || ':' || (x ->> 'qty'), ',' order by x ->> 'variant_id', x ->> 'qty')) into v_hash from jsonb_array_elements(p_items) x;

  if p_checkout_key is not null then
    -- requests for the same checkout wait for each other
    perform pg_advisory_xact_lock(hashtextextended(coalesce(p_user_id::text, 'guest') || p_checkout_key, 0));
    -- this bag is already paid for: hand back that order before looking at stock or prices
    select * into o from public.orders where user_id is not distinct from p_user_id and checkout_key = p_checkout_key and items_hash = v_hash
      and status in ('paid', 'cod_confirmed', 'fulfilled') and created_at > now() - interval '24 hours' order by created_at desc limit 1;
    if o.id is not null then
      return query select o.id, o.number, o.total_paise, o.pay_now_paise, o.payment_mode, o.status, o.razorpay_order_id; return;
    end if;
  end if;

  if p_shipping is null or p_billing is null then raise exception 'address not found'; end if;

  for it in select * from jsonb_array_elements(p_items) loop
    v_qty := (it ->> 'qty')::integer;
    if v_qty is null or v_qty < 1 or v_qty > 20 then raise exception 'bad quantity'; end if;
    select va.id, va.size, va.stock, pr.id as pid, pr.name, pr.price_paise, pr.cod_advance_paise into v
      from public.variants va join public.products pr on pr.id = va.product_id
      where va.id = (it ->> 'variant_id')::uuid and pr.active;
    if v.id is null then raise exception 'item not found'; end if;
    if v.stock < v_qty then raise exception 'only % left of % size %', v.stock, v.name, v.size; end if;
    v_sub := v_sub + v.price_paise * v_qty;
    if v.cod_advance_paise is not null then v_cod := least(coalesce(v_cod, v.cod_advance_paise), v.cod_advance_paise); end if;
  end loop;

  v_mode := case when v_sub = 0 then 'free' else p_payment_mode end;
  -- COD: Rs 99 online now (a test product can set its own), then the full price on delivery
  v_cod := case when v_mode = 'cod' then coalesce(v_cod, 9900) else 0 end;
  v_total := v_sub + v_cod;
  v_now := case v_mode when 'cod' then v_cod else v_total end;

  if p_checkout_key is not null then
    -- same bag, details, payment choice and price, not paid yet: use that order again
    select * into o from public.orders where user_id is not distinct from p_user_id and checkout_key = p_checkout_key and items_hash = v_hash
      and status in ('pending', 'failed') and payment_mode = v_mode and subtotal_paise = v_sub and total_paise = v_total and pay_now_paise = v_now
      and customer_email is not distinct from p_email
      and shipping_address = p_shipping and billing_address = p_billing and created_at > now() - interval '24 hours' order by created_at desc limit 1;
  end if;
  if o.id is null then
    insert into public.orders (user_id, subtotal_paise, shipping_paise, total_paise, billing_address, shipping_address, payment_mode, pay_now_paise, customer_email, checkout_key, items_hash)
    values (p_user_id, v_sub, 0, v_total, p_billing, p_shipping, v_mode, v_now, p_email, p_checkout_key, v_hash)
    returning * into o;
    insert into public.order_items (order_id, variant_id, product_id, name, size, unit_price_paise, qty)
    select o.id, va.id, pr.id, pr.name, va.size, pr.price_paise, (x ->> 'qty')::integer
    from jsonb_array_elements(p_items) x
    join public.variants va on va.id = (x ->> 'variant_id')::uuid
    join public.products pr on pr.id = va.product_id;
  end if;
  return query select o.id, o.number, o.total_paise, o.pay_now_paise, o.payment_mode, o.status, o.razorpay_order_id;
end $$;
