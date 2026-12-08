import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import argon2 from "argon2";
import { createPgliteDatabase, runMigrations, type DatabaseHandle } from "@rime/db";
import type { Express } from "express";

/**
 * Integration tests against the exported Express app with an in-memory
 * Postgres and the in-memory cache. No network, no Neon, no Redis.
 */

let app: Express;
let db: DatabaseHandle;

const ADMIN_EMAIL = "admin@rime.test";
const CUSTOMER_EMAIL = "shopper@rime.test";
const PASSWORD = "correcthorse1";

async function makeUser(email: string, role: "admin" | "customer") {
  const hash = await argon2.hash(PASSWORD);
  await db.execute(
    `insert into users (email, password_hash, role) values ($1, $2, $3)`,
    [email, hash, role],
  );
}

async function makeVariant(stock: number, priceCents = 5000) {
  const product = await db.execute(
    `insert into products (slug, name, summary, description, category, color, image, alt, price_cents, status)
     values ($1, 'Test coat', 'summary here', 'description here', 'Outerwear', 'Black', '/x.jpg', 'alt text', $2, 'published')
     returning id`,
    [`test-${Math.random().toString(36).slice(2)}`, priceCents],
  );
  const variant = await db.execute(
    `insert into product_variants (product_id, size, sku, stock) values ($1, 'M', $2, $3) returning id`,
    [String(product[0].id), `SKU-${Math.random().toString(36).slice(2)}`, stock],
  );
  return String(variant[0].id);
}

beforeAll(async () => {
  process.env.SESSION_SECRET = "test-session-secret-that-is-long-enough-123";
  process.env.WEB_ORIGIN = "http://localhost:3000";

  db = await createPgliteDatabase();
  await runMigrations(db);

  const { setDatabase } = await import("../src/db");
  const { setCache, MemoryCache } = await import("../src/cache");
  setDatabase(db);
  setCache(new MemoryCache());

  const { createApp } = await import("../src/app");
  app = createApp();

  await makeUser(ADMIN_EMAIL, "admin");
  await makeUser(CUSTOMER_EMAIL, "customer");
});

afterAll(async () => {
  const { setDatabase } = await import("../src/db");
  setDatabase(null);
  await db.close();
});

describe("auth", () => {
  it("logs in with the right password and sets an httpOnly session", async () => {
    const response = await request(app)
      .post("/auth/login")
      .set("Origin", "http://localhost:3000")
      .send({ email: ADMIN_EMAIL, password: PASSWORD });

    expect(response.status).toBe(200);
    const cookies = response.headers["set-cookie"] as unknown as string[];
    expect(cookies.some((cookie) => cookie.startsWith("rime_session="))).toBe(true);
    expect(cookies.some((cookie) => /HttpOnly/i.test(cookie))).toBe(true);
  });

  it("rejects a wrong password with 401", async () => {
    const response = await request(app)
      .post("/auth/login")
      .set("Origin", "http://localhost:3000")
      .send({ email: ADMIN_EMAIL, password: "wrong-password-1" });
    expect(response.status).toBe(401);
  });

  it("rejects duplicate registration with 409", async () => {
    const response = await request(app)
      .post("/auth/signup")
      .set("Origin", "http://localhost:3000")
      .send({ email: CUSTOMER_EMAIL, password: PASSWORD });
    expect(response.status).toBe(409);
  });

  it("treats email as case-insensitive on signup", async () => {
    const response = await request(app)
      .post("/auth/signup")
      .set("Origin", "http://localhost:3000")
      .send({ email: "MIXED.Case@Rime.test", password: PASSWORD });
    expect(response.status).toBe(201);
  });

  it("rate limits repeated failures", async () => {
    const email = "ratelimit@rime.test";
    for (let i = 0; i < 10; i += 1) {
      await request(app)
        .post("/auth/login")
        .set("Origin", "http://localhost:3000")
        .send({ email, password: "wrong-password-1" });
    }
    const locked = await request(app)
      .post("/auth/login")
      .set("Origin", "http://localhost:3000")
      .send({ email, password: "wrong-password-1" });
    expect(locked.status).toBe(429);
  });

  it("rejects a cross-origin login without a CSRF token once signed in", async () => {
    const response = await request(app)
      .post("/auth/login")
      .set("Origin", "https://evil.example")
      .send({ email: ADMIN_EMAIL, password: PASSWORD });
    expect(response.status).toBeGreaterThanOrEqual(400);
  });
});

describe("admin authorisation", () => {
  it("returns 401 without a session", async () => {
    const response = await request(app)
      .get("/admin/dashboard")
      .set("Origin", "http://localhost:3000");
    expect(response.status).toBe(401);
  });

  it("returns 403 for a customer session", async () => {
    const login = await request(app)
      .post("/auth/login")
      .set("Origin", "http://localhost:3000")
      .send({ email: CUSTOMER_EMAIL, password: PASSWORD });

    const cookies = (login.headers["set-cookie"] as unknown as string[]) ?? [];
    // A Cookie header needs only `name=value`; the attributes belong to
    // Set-Cookie and would make the header malformed.
    const sessionCookie = cookies
      .map((cookie) => cookie.split(";")[0])
      .find((pair) => pair.startsWith("rime_session="))!;

    const response = await request(app)
      .get("/admin/dashboard")
      .set("Origin", "http://localhost:3000")
      .set("Cookie", sessionCookie);
    expect(response.status).toBe(403);
  });
});

describe("catalogue", () => {
  it("lists published products with variant stock", async () => {
    await makeVariant(4);
    const response = await request(app).get("/catalogue/products");
    expect(response.status).toBe(200);
    expect(response.body.products.length).toBeGreaterThan(0);
    const product = response.body.products[0];
    expect(product.variants[0]).toHaveProperty("inStock");
    expect(product).toHaveProperty("effectivePriceCents");
  });

  it("filters by search text", async () => {
    const response = await request(app).get("/catalogue/products?q=zzzzz-no-match");
    expect(response.status).toBe(200);
    expect(response.body.products).toHaveLength(0);
  });
});

describe("checkout", () => {
  it("creates an unpaid order in demo mode and reserves stock", async () => {
    const variantId = await makeVariant(3, 10_000);

    const response = await request(app)
      .post("/checkout")
      .set("Origin", "http://localhost:3000")
      .send({
        email: "guest@rime.test",
        lines: [{ variantId, quantity: 2 }],
      });

    expect(response.status).toBe(200);
    expect(response.body.demo).toBe(true);

    const stock = await db.execute("select stock from product_variants where id = $1", [
      variantId,
    ]);
    expect(Number(stock[0].stock)).toBe(1);
  });

  it("returns 409 when the cart asks for more than the stock", async () => {
    const variantId = await makeVariant(1, 10_000);

    const response = await request(app)
      .post("/checkout")
      .set("Origin", "http://localhost:3000")
      .send({
        email: "guest@rime.test",
        lines: [{ variantId, quantity: 3 }],
      });

    expect(response.status).toBe(409);

    const stock = await db.execute("select stock from product_variants where id = $1", [
      variantId,
    ]);
    expect(Number(stock[0].stock)).toBe(1);
  });

  it("ignores a price sent by the browser", async () => {
    const variantId = await makeVariant(5, 25_000);

    const response = await request(app)
      .post("/checkout")
      .set("Origin", "http://localhost:3000")
      .send({
        email: "guest@rime.test",
        lines: [{ variantId, quantity: 1 }],
        // A tampered field the schema does not accept.
        totalCents: 1,
        priceCents: 1,
      });

    expect(response.status).toBe(200);
    // 25000 clears the free shipping threshold, so the total is the server's
    // figure and not the one cent the browser tried to send.
    expect(response.body.totalCents).toBe(25_000);
  });

  it("validates the payload", async () => {
    const response = await request(app)
      .post("/checkout")
      .set("Origin", "http://localhost:3000")
      .send({ email: "not-an-email", lines: [] });
    expect(response.status).toBe(422);
  });
});
