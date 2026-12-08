// Throwaway spike: prove that a single-statement, guarded reservation is atomic
// and that a failure in a later line rolls back every earlier decrement.
// Run against PGlite, which is real Postgres compiled to wasm.

const { PGlite } = require('/tmp/rime-spike/node_modules/@electric-sql/pglite/dist/index.cjs');

const db = new PGlite();

async function sql(text, params = []) {
  const res = await db.query(text, params);
  return res.rows;
}

async function createFunction() {
  await sql(`
    create or replace function rime_reserve_and_create_order(payload jsonb)
    returns text
    language plpgsql
    as $$
    declare
      v_line jsonb;
      v_rows integer;
      v_order_id text := payload->>'orderId';
      v_order_number text := payload->>'orderNumber';
      v_total integer := (payload->>'totalCents')::int;
      v_session text := payload->>'stripeSessionId';
    begin
      -- Insert the header first: order_items has a foreign key to orders.
      -- If any line below fails, this insert rolls back with everything else.
      insert into orders (id, order_number, total_cents, status, stripe_session_id)
      values (v_order_id, v_order_number, v_total, 'pending_payment', v_session);

      for v_line in select * from jsonb_array_elements(payload->'lines')
      loop
        update product_variants
           set stock = stock - (v_line->>'quantity')::int
         where id = v_line->>'variantId'
           and stock >= (v_line->>'quantity')::int;

        get diagnostics v_rows = row_count;
        if v_rows = 0 then
          raise exception 'insufficient stock for variant %', v_line->>'variantId'
            using errcode = 'RIME1';
        end if;

        insert into order_items (
          id, order_id, variant_id, quantity, unit_price_cents, line_total_cents
        ) values (
          v_order_id || ':' || (v_line->>'variantId'),
          v_order_id,
          v_line->>'variantId',
          (v_line->>'quantity')::int,
          (v_line->>'unitPriceCents')::int,
          (v_line->>'unitPriceCents')::int * (v_line->>'quantity')::int
        );
      end loop;

      return v_order_id;
    end
    $$`);
}

async function reset() {
  await sql(`drop table if exists order_items, orders, product_variants cascade`);
  await sql(`drop function if exists rime_reserve_and_create_order`);
  await sql(`
    create table product_variants (
      id text primary key,
      product_name text not null,
      size text not null,
      stock integer not null,
      constraint stock_non_negative check (stock >= 0)
    )`);
  await sql(`
    create table orders (
      id text primary key,
      order_number text unique not null,
      total_cents integer not null,
      status text not null,
      stripe_session_id text unique
    )`);
  await sql(`
    create table order_items (
      id text primary key,
      order_id text not null references orders(id),
      variant_id text not null references product_variants(id),
      quantity integer not null,
      unit_price_cents integer not null,
      line_total_cents integer not null,
      unique (order_id, variant_id)
    )`);
  await createFunction();
}

// The mechanism under test.
// - One call, one round trip, therefore one implicit transaction.
// - Each line is a guarded conditional update: it only decrements when
//   stock >= quantity. Read-then-write is what oversells; this is not that.
// - If any guard matches zero rows, we raise a distinctive SQLSTATE, which
//   aborts the whole function and rolls back every earlier decrement.
function payload(orderId, lines, total = 10000) {
  return {
    orderId,
    orderNumber: 'RIME-' + orderId,
    totalCents: total,
    stripeSessionId: null,
    lines: lines.map(([variantId, quantity]) => ({
      variantId,
      quantity,
      unitPriceCents: 1000,
    })),
  };
}

async function main() {
  const results = [];

  // 1. Happy path decrements stock and creates the order.
  await reset();
  await sql(`insert into product_variants values ('v1','Boot','42',5)`);
  await sql(`select rime_reserve_and_create_order($1::jsonb)`, [
    JSON.stringify(payload('o1', [['v1', 2]])),
  ]);
  const afterHappy = await sql(`select stock from product_variants where id='v1'`);
  const orders1 = await sql(`select count(*)::int as n from orders`);
  results.push(['happy path stock 5-2=3', Number(afterHappy[0].stock) === 3]);
  results.push(['happy path order created', orders1[0].n === 1]);

  // 2. Over-request is rejected with the distinctive code.
  let code = null;
  try {
    await sql(`select rime_reserve_and_create_order($1::jsonb)`, [
      JSON.stringify(payload('o2', [['v1', 4]])),
    ]);
  } catch (err) {
    code = err.code || err.sqlState || String(err.message);
  }
  const afterOver = await sql(`select stock from product_variants where id='v1'`);
  const orders2 = await sql(`select count(*)::int as n from orders`);
  results.push(['over-request stock unchanged (3)', Number(afterOver[0].stock) === 3]);
  results.push(['over-request created no order', orders2[0].n === 1]);
  results.push(['over-request raised RIME1', String(code).includes('RIME1')]);

  // 3. Multi-line cart where the SECOND line fails must roll back the FIRST.
  await reset();
  await sql(`insert into product_variants values ('a','Coat','M',3)`);
  await sql(`insert into product_variants values ('b','Beanie','OS',1)`);
  let code2 = null;
  try {
    await sql(`select rime_reserve_and_create_order($1::jsonb)`, [
      JSON.stringify(payload('o3', [['a', 2], ['b', 5]])),
    ]);
  } catch (err) {
    code2 = err.code || err.sqlState || String(err.message);
  }
  const afterRollback = await sql(`select id, stock from product_variants order by id`);
  const orders3 = await sql(`select count(*)::int as n from orders`);
  const items3 = await sql(`select count(*)::int as n from order_items`);
  results.push(['rollback: line a stock still 3', Number(afterRollback[0].stock) === 3]);
  results.push(['rollback: line b stock still 1', Number(afterRollback[1].stock) === 1]);
  results.push(['rollback: no order row', orders3[0].n === 0]);
  results.push(['rollback: no order_items row', items3[0].n === 0]);

  // 4. Duplicate stripe session id is rejected by the unique index.
  await reset();
  await sql(`insert into product_variants values ('v1','Boot','42',10)`);
  await sql(`select rime_reserve_and_create_order($1::jsonb)`, [
    JSON.stringify({ ...payload('o4', [['v1', 1]]), stripeSessionId: 'sess_1' }),
  ]);
  let dupFailed = false;
  try {
    await sql(`select rime_reserve_and_create_order($1::jsonb)`, [
      JSON.stringify({ ...payload('o5', [['v1', 1]]), stripeSessionId: 'sess_1' }),
    ]);
  } catch {
    dupFailed = true;
  }
  const stockAfterDup = await sql(`select stock from product_variants where id='v1'`);
  results.push(['duplicate session rejected', dupFailed]);
  results.push(['duplicate session rolled back stock to 9', Number(stockAfterDup[0].stock) === 9]);

  let allPass = true;
  for (const [label, ok] of results) {
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`);
    if (!ok) allPass = false;
  }
  console.log(allPass ? '\nALL PROPERTIES HOLD' : '\nSOME PROPERTIES FAILED');
  process.exit(allPass ? 0 : 1);
}

main().catch((err) => {
  console.error('SPIKE ERROR', err);
  process.exit(2);
});
