import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  checkout,
  CheckoutError,
  createPgliteDatabase,
  releaseOrder,
  runMigrations,
  type DatabaseHandle,
} from "../src/index";

/**
 * These tests run against PGlite, which is real Postgres compiled to wasm, so
 * the checkout function is exercised exactly as it runs in production.
 *
 * What PGlite cannot show is a row-lock race, because it is a single embedded
 * connection. The no-oversell claim therefore rests on Postgres READ COMMITTED
 * semantics (a second UPDATE re-checks its WHERE clause against the committed
 * row) and needs one run against a Neon branch before launch.
 */

let handle: DatabaseHandle;

async function seedVariant(size: string, stock: number, priceCents = 1000) {
  const product = await handle.execute(
    `insert into products (slug, name, summary, description, category, color, image, alt, price_cents, status)
     values ($1, $2, 'summary text', 'description text', 'Outerwear', 'Black', '/img.jpg', 'alt text', $3, 'published')
     returning id`,
    [`p-${size}-${stock}-${Math.random().toString(36).slice(2)}`, `Product ${size}`, priceCents],
  );
  const productId = String(product[0].id);
  const variant = await handle.execute(
    `insert into product_variants (product_id, size, sku, stock)
     values ($1, $2, $3, $4) returning id`,
    [productId, size, `SKU-${Math.random().toString(36).slice(2)}`, stock],
  );
  return { productId, variantId: String(variant[0].id) };
}

function orderNumber() {
  return `RIME-${Math.random().toString(36).slice(2, 10).toUpperCase()}`;
}

beforeEach(async () => {
  handle = await createPgliteDatabase();
  await runMigrations(handle);
});

afterEach(async () => {
  await handle.close();
});

describe("atomic checkout", () => {
  it("reserves stock and creates the order", async () => {
    const { variantId } = await seedVariant("M", 5, 1000);

    const result = await checkout(handle, {
      orderNumber: orderNumber(),
      email: "a@example.com",
      lines: [{ variantId, quantity: 2 }],
    });

    const stock = await handle.execute("select stock from product_variants where id = $1", [
      variantId,
    ]);
    expect(Number(stock[0].stock)).toBe(3);
    expect(result.subtotalCents).toBe(2000);
    expect(result.totalCents).toBe(3500); // 2000 + 1500 shipping
  });

  it("rejects an order larger than the stock and changes nothing", async () => {
    const { variantId } = await seedVariant("M", 3, 1000);

    await expect(
      checkout(handle, {
        orderNumber: orderNumber(),
        email: "a@example.com",
        lines: [{ variantId, quantity: 4 }],
      }),
    ).rejects.toBeInstanceOf(CheckoutError);

    const stock = await handle.execute("select stock from product_variants where id = $1", [
      variantId,
    ]);
    const orders = await handle.execute("select count(*)::int as n from orders");
    expect(Number(stock[0].stock)).toBe(3);
    expect(Number(orders[0].n)).toBe(0);
  });

  it("rolls back every line when a later line fails", async () => {
    const a = await seedVariant("A", 3, 1000);
    const b = await seedVariant("B", 1, 1000);

    await expect(
      checkout(handle, {
        orderNumber: orderNumber(),
        email: "a@example.com",
        lines: [
          { variantId: a.variantId, quantity: 2 },
          { variantId: b.variantId, quantity: 5 },
        ],
      }),
    ).rejects.toBeInstanceOf(CheckoutError);

    const stock = await handle.execute(
      "select id, stock from product_variants order by size",
    );
    expect(stock.map((row) => Number(row.stock))).toEqual([3, 1]);
    const orders = await handle.execute("select count(*)::int as n from orders");
    const items = await handle.execute("select count(*)::int as n from order_items");
    expect(Number(orders[0].n)).toBe(0);
    expect(Number(items[0].n)).toBe(0);
  });

  it("rejects a duplicate Stripe session and rolls back its stock change", async () => {
    const { variantId } = await seedVariant("M", 10, 1000);
    const session = "cs_test_123";

    await checkout(handle, {
      orderNumber: orderNumber(),
      email: "a@example.com",
      stripeSessionId: session,
      lines: [{ variantId, quantity: 1 }],
    });

    await expect(
      checkout(handle, {
        orderNumber: orderNumber(),
        email: "a@example.com",
        stripeSessionId: session,
        lines: [{ variantId, quantity: 1 }],
      }),
    ).rejects.toBeTruthy();

    const stock = await handle.execute("select stock from product_variants where id = $1", [
      variantId,
    ]);
    expect(Number(stock[0].stock)).toBe(9);
  });

  it("applies the free shipping threshold exactly at the boundary", async () => {
    const below = await seedVariant("M", 5, 19998);
    const at = await seedVariant("L", 5, 20000);

    const low = await checkout(handle, {
      orderNumber: orderNumber(),
      email: "a@example.com",
      lines: [{ variantId: below.variantId, quantity: 1 }],
    });
    const free = await checkout(handle, {
      orderNumber: orderNumber(),
      email: "a@example.com",
      lines: [{ variantId: at.variantId, quantity: 1 }],
    });

    expect(low.shippingCents).toBe(1500);
    expect(free.shippingCents).toBe(0);
  });

  it("applies a percentage discount without exceeding the subtotal", async () => {
    const { variantId } = await seedVariant("M", 10, 10000);
    await handle.execute(
      `insert into discount_codes (code, kind, value, active) values ('TAKE10', 'percent', 10, true)`,
    );

    const result = await checkout(handle, {
      orderNumber: orderNumber(),
      email: "a@example.com",
      discountCode: "take10",
      lines: [{ variantId, quantity: 1 }],
    });

    expect(result.discountCents).toBe(1000);
    expect(result.totalCents).toBe(10500); // 10000 + 1500 - 1000
  });

  it("refuses a fixed discount larger than the subtotal", async () => {
    const { variantId } = await seedVariant("M", 10, 1000);
    await handle.execute(
      `insert into discount_codes (code, kind, value, active) values ('BIG', 'fixed', 99999, true)`,
    );

    const result = await checkout(handle, {
      orderNumber: orderNumber(),
      email: "a@example.com",
      discountCode: "BIG",
      lines: [{ variantId, quantity: 1 }],
    });

    expect(result.discountCents).toBe(1000);
    expect(result.totalCents).toBe(1500); // only shipping left
  });

  it("enforces a usage limit atomically", async () => {
    const { variantId } = await seedVariant("M", 10, 1000);
    await handle.execute(
      `insert into discount_codes (code, kind, value, usage_limit, active) values ('ONCE', 'fixed', 100, 1, true)`,
    );

    await checkout(handle, {
      orderNumber: orderNumber(),
      email: "a@example.com",
      discountCode: "ONCE",
      lines: [{ variantId, quantity: 1 }],
    });

    await expect(
      checkout(handle, {
        orderNumber: orderNumber(),
        email: "a@example.com",
        discountCode: "ONCE",
        lines: [{ variantId, quantity: 1 }],
      }),
    ).rejects.toBeInstanceOf(CheckoutError);

    const usage = await handle.execute(
      `select usage_count from discount_codes where code = 'ONCE'`,
    );
    expect(Number(usage[0].usage_count)).toBe(1);
  });

  it("rejects a code below its minimum spend", async () => {
    const { variantId } = await seedVariant("M", 10, 1000);
    await handle.execute(
      `insert into discount_codes (code, kind, value, min_subtotal_cents, active)
       values ('MIN500', 'fixed', 100, 50000, true)`,
    );

    await expect(
      checkout(handle, {
        orderNumber: orderNumber(),
        email: "a@example.com",
        discountCode: "MIN500",
        lines: [{ variantId, quantity: 1 }],
      }),
    ).rejects.toBeInstanceOf(CheckoutError);
  });

  it("releases stock for an unpaid order exactly once", async () => {
    const { variantId } = await seedVariant("M", 4, 1000);
    const result = await checkout(handle, {
      orderNumber: orderNumber(),
      email: "a@example.com",
      lines: [{ variantId, quantity: 3 }],
    });

    const first = await releaseOrder(handle, result.orderId);
    const second = await releaseOrder(handle, result.orderId);

    const stock = await handle.execute("select stock from product_variants where id = $1", [
      variantId,
    ]);
    expect(first).toBe(true);
    expect(second).toBe(false);
    expect(Number(stock[0].stock)).toBe(4);
  });

  it("never lets stock go negative", async () => {
    const { variantId } = await seedVariant("M", 1, 1000);

    await checkout(handle, {
      orderNumber: orderNumber(),
      email: "a@example.com",
      lines: [{ variantId, quantity: 1 }],
    });

    await expect(
      checkout(handle, {
        orderNumber: orderNumber(),
        email: "a@example.com",
        lines: [{ variantId, quantity: 1 }],
      }),
    ).rejects.toBeInstanceOf(CheckoutError);

    const rows = await handle.execute(
      "select stock from product_variants where stock < 0",
    );
    expect(rows).toHaveLength(0);
  });
});

describe("checkout source guard", () => {
  it("does not use a multi-CTE update, which is known to leak stock", async () => {
    const { readFileSync } = await import("node:fs");
    const sql = readFileSync(
      new URL("../migrations/0002_checkout_function.sql", import.meta.url),
      "utf8",
    );
    // A `with ... update` reservation-style statement must never come back.
    expect(sql).not.toMatch(/with\s+\w+\s+as\s*\(\s*\n?\s*update/i);
  });
});
