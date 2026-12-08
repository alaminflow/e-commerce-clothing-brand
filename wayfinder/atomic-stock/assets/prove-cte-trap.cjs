// Negative proof: the "obvious" single-statement CTE approach silently
// decrements stock even when the order cannot be created. This is the
// failure mode that passes single-threaded tests and oversells in production.

const { PGlite } = require('/tmp/rime-spike/node_modules/@electric-sql/pglite/dist/index.cjs');

const db = new PGlite();

async function sql(text, params = []) {
  return (await db.query(text, params)).rows;
}

async function main() {
  await sql(`drop table if exists order_items, orders, product_variants cascade`);
  await sql(`create table product_variants (id text primary key, stock integer not null, check (stock >= 0))`);
  await sql(`create table orders (id text primary key)`);
  await sql(`create table order_items (id text primary key, order_id text references orders(id), variant_id text)`);
  await sql(`insert into product_variants values ('a', 3), ('b', 1)`);

  // A cart asking for 2 of 'a' and 5 of 'b'. 'b' only has 1, so this must fail
  // and change nothing.
  const requested = JSON.stringify([
    { variant_id: 'a', quantity: 2 },
    { variant_id: 'b', quantity: 5 },
  ]);

  const naive = `
    with requested as (
      select * from jsonb_to_recordset($1::jsonb) as x(variant_id text, quantity int)
    ),
    updated as (
      update product_variants pv
         set stock = pv.stock - r.quantity
        from requested r
       where pv.id = r.variant_id
         and pv.stock >= r.quantity
      returning r.variant_id
    ),
    created as (
      insert into orders (id)
      select 'order-1'
       where (select count(*) from updated) = (select count(*) from requested)
      returning id
    )
    insert into order_items (id, order_id, variant_id)
    select updated.variant_id, created.id, updated.variant_id
      from updated, created
    returning order_id
  `;

  let error = null;
  try {
    await sql(naive, [requested]);
  } catch (err) {
    error = err.message;
  }

  const after = await sql(`select id, stock from product_variants order by id`);
  const orders = await sql(`select count(*)::int as n from orders`);
  const items = await sql(`select count(*)::int as n from order_items`);

  console.log('statement error   :', error ?? 'none (it "succeeded")');
  console.log('stock after       :', after.map((r) => `${r.id}=${r.stock}`).join(' '));
  console.log('orders created    :', orders[0].n);
  console.log('order_items rows  :', items[0].n);
  console.log('');
  console.log('EXPECTED if atomic: stock a=3 b=1, orders 0, items 0');
  const leaked = Number(after[0].stock) !== 3;
  console.log(leaked ? 'PROVEN BUG: stock for "a" was decremented with no order.' : 'no leak observed');
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(2);
});
