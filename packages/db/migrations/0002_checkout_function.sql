-- Atomic checkout.
--
-- The Neon HTTP driver cannot hold an interactive transaction across round
-- trips (drizzle-orm/neon-http throws on db.transaction), so the whole
-- checkout runs as one function call: one round trip, one implicit
-- transaction.
--
-- Every line is a guarded UPDATE (`where stock >= qty`). Success is decided
-- by the affected row count, never by reading stock first — a read-then-write
-- is what oversells under concurrency. A zero count raises RIME1, which aborts
-- the whole function and rolls back every line already decremented.
--
-- Do not rewrite this as a multi-CTE statement. That form leaks stock: each
-- CTE sees its own snapshot, so the decrement commits even when the order
-- insert matches nothing. There is a regression test for this.

create or replace function rime_checkout(payload jsonb)
returns jsonb
language plpgsql
as $$
declare
  v_order_id        uuid := gen_random_uuid();
  v_order_number    text := payload->>'orderNumber';
  v_user_id         uuid := nullif(payload->>'userId', '')::uuid;
  v_email           text := payload->>'email';
  v_customer_name   text := nullif(payload->>'customerName', '');
  v_stripe_session  text := nullif(payload->>'stripeSessionId', '');
  v_reservation     integer := coalesce((payload->>'reservationMinutes')::int, 30);
  v_line            jsonb;
  v_rows            integer;
  v_variant         uuid;
  v_quantity        integer;
  v_unit_price      integer;
  v_subtotal        integer := 0;
  v_shipping        integer := 0;
  v_discount        integer := 0;
  v_points_discount integer := 0;
  v_total           integer := 0;
  v_code            text := nullif(payload->>'discountCode', '');
  v_code_row        record;
  v_redeem_points   integer := coalesce((payload->>'redeemPoints')::int, 0);
  v_points_cents    integer := 0;
  v_balance         bigint := 0;
  v_earned          integer := 0;
  v_address_id      uuid;
begin
  if payload->'lines' is null or jsonb_array_length(payload->'lines') = 0 then
    raise exception 'empty cart' using errcode = 'RIME2';
  end if;

  -- Create the header first: order_items has a foreign key to orders, so
  -- inserting the lines first would fail even for a healthy cart.
  insert into orders (
    id, order_number, user_id, email, customer_name, status,
    subtotal_cents, shipping_cents, total_cents, stripe_session_id,
    reservation_expires_at
  ) values (
    v_order_id, v_order_number, v_user_id, v_email, v_customer_name, 'pending_payment',
    0, 0, 0, v_stripe_session,
    now() + make_interval(mins => v_reservation)
  );

  -- Reserve stock and snapshot each line.
  for v_line in select * from jsonb_array_elements(payload->'lines')
  loop
    v_variant := (v_line->>'variantId')::uuid;
    v_quantity := (v_line->>'quantity')::int;

    if v_quantity is null or v_quantity < 1 then
      raise exception 'invalid quantity for variant %', v_variant using errcode = 'RIME2';
    end if;

    update product_variants
       set stock = stock - v_quantity
     where id = v_variant
       and stock >= v_quantity;

    get diagnostics v_rows = row_count;
    if v_rows = 0 then
      raise exception 'insufficient stock for variant %', v_variant using errcode = 'RIME1';
    end if;

    -- Snapshot the price the customer actually pays. A sale price applies
    -- while it is set and has not expired; otherwise the list price is used.
    select case
             when p.sale_price_cents is not null
              and (p.sale_ends_at is null or p.sale_ends_at > now())
              and p.sale_price_cents < p.price_cents
             then p.sale_price_cents
             else p.price_cents
           end
      into v_unit_price
      from product_variants pv
      join products p on p.id = pv.product_id
     where pv.id = v_variant;

    if v_unit_price is null then
      raise exception 'unknown variant %', v_variant using errcode = 'RIME2';
    end if;

    insert into order_items (
      order_id, variant_id, product_id, product_name, size,
      unit_price_cents, quantity, line_total_cents
    )
    select v_order_id, v_variant, pv.product_id, p.name, pv.size,
           v_unit_price, v_quantity, v_unit_price * v_quantity
      from product_variants pv
      join products p on p.id = pv.product_id
     where pv.id = v_variant;

    v_subtotal := v_subtotal + (v_unit_price * v_quantity);
  end loop;

  -- Shipping follows the same rule the storefront shows: free above the
  -- threshold, otherwise a flat fee.
  v_shipping := case when v_subtotal >= 20000 then 0 else 1500 end;

  -- Discount code: check and consume in the same transaction so two buyers
  -- cannot both spend the last allowed use.
  if v_code is not null then
    select * into v_code_row
      from discount_codes
     where lower(code) = lower(v_code)
     for update;

    if not found then
      raise exception 'unknown discount code' using errcode = 'RIME3';
    end if;
    if not v_code_row.active then
      raise exception 'discount code inactive' using errcode = 'RIME3';
    end if;
    if v_code_row.expires_at is not null and v_code_row.expires_at <= now() then
      raise exception 'discount code expired' using errcode = 'RIME3';
    end if;
    if v_code_row.min_subtotal_cents is not null and v_subtotal < v_code_row.min_subtotal_cents then
      raise exception 'order below the discount minimum' using errcode = 'RIME3';
    end if;
    if v_code_row.usage_limit is not null and v_code_row.usage_count >= v_code_row.usage_limit then
      raise exception 'discount code fully redeemed' using errcode = 'RIME3';
    end if;

    if v_code_row.kind = 'percent' then
      v_discount := floor(v_subtotal * least(v_code_row.value, 100) / 100.0);
    else
      v_discount := least(v_code_row.value, v_subtotal);
    end if;

    update discount_codes
       set usage_count = usage_count + 1
     where id = v_code_row.id;
  end if;

  -- Loyalty points: debit the ledger only if the balance covers it.
  if v_redeem_points > 0 and v_user_id is not null then
    select coalesce(sum(points), 0) into v_balance
      from loyalty_ledger
     where user_id = v_user_id;

    if v_balance < v_redeem_points then
      raise exception 'not enough points' using errcode = 'RIME4';
    end if;

    v_points_cents := least(v_redeem_points, v_subtotal - v_discount + v_shipping);

    insert into loyalty_ledger (user_id, order_id, kind, points)
    values (v_user_id, v_order_id, 'spend', -v_redeem_points);
  end if;

  v_total := greatest(0, v_subtotal + v_shipping - v_discount - v_points_cents);

  update orders
     set subtotal_cents = v_subtotal,
         shipping_cents = v_shipping,
         discount_cents = v_discount,
         points_discount_cents = v_points_cents,
         total_cents = v_total
   where id = v_order_id;

  if v_code is not null then
    insert into discount_redemptions (code_id, order_id, amount_cents)
    values (v_code_row.id, v_order_id, v_discount);
  end if;

  -- Points are earned when the order is paid, not now, so pending orders do
  -- not inflate the balance.

  return jsonb_build_object(
    'orderId', v_order_id,
    'orderNumber', v_order_number,
    'subtotalCents', v_subtotal,
    'shippingCents', v_shipping,
    'discountCents', v_discount,
    'pointsDiscountCents', v_points_cents,
    'totalCents', v_total
  );
end;
$$;

-- Releasing stock from an unpaid order. Kept as its own function so the cron
-- job and the lazy sweep both call the same idempotent code: only an order
-- still in pending_payment is released, and only once.
create or replace function rime_release_order(p_order_id uuid)
returns boolean
language plpgsql
as $$
declare
  v_status text;
  v_line record;
begin
  select status into v_status
    from orders
   where id = p_order_id
   for update;

  if not found or v_status <> 'pending_payment' then
    return false;
  end if;

  for v_line in
    select variant_id, quantity from order_items where order_id = p_order_id
  loop
    update product_variants
       set stock = stock + v_line.quantity
     where id = v_line.variant_id;
  end loop;

  update orders
     set status = 'cancelled',
         cancelled_at = now(),
         updated_at = now()
   where id = p_order_id;

  return true;
end;
$$;
