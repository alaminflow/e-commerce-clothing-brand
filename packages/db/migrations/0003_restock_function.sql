-- Manual restock for an order whose goods have physically come back.
--
-- Deliberately separate from cancellation: a refund on a fulfilled order does
-- not restock on its own, because the parcel may never arrive or may arrive
-- damaged. This is the audited, explicit action.
--
-- It is guarded so calling it twice restocks once. The guard is a status flag
-- written in the same transaction as the stock; `orders.restocked_at` records
-- that the goods are back.

alter table orders
  add column if not exists restocked_at timestamptz;

create or replace function rime_restock_order(p_order_id uuid)
returns boolean
language plpgsql
as $$
declare
  v_status text;
  v_line   record;
begin
  select status into v_status
    from orders
   where id = p_order_id
   for update;

  if not found then
    return false;
  end if;

  -- Only orders that took stock can give it back, and only once.
  if v_status not in ('cancelled', 'refunded', 'fulfilled') then
    return false;
  end if;

  if exists (select 1 from orders where id = p_order_id and restocked_at is not null) then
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
     set restocked_at = now(), updated_at = now()
   where id = p_order_id;

  return true;
end;
$$;
