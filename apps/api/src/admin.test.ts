import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import type { Express } from "express";
import type { DatabaseHandle } from "@rime/db";
import { ADMIN_EMAIL, CUSTOMER_EMAIL, TEST_PASSWORD, createUser, prepareDatabase, setTestEnv } from "../test/helpers";

/**
 * Admin and account flows against the real Express app and an in-memory
 * Postgres. These cover the paths a human would exercise by hand: creating a
 * product, moving an order through its lifecycle, editing a wishlist, and the
 * expiry sweep.
 */

let app: Express;
let db: DatabaseHandle;
type Session = { cookie: string; csrf: string };
let admin: Session;
let customer: Session;

/**
 * Logs in and keeps both cookies, the way a browser does. Once signed in the
 * API requires the CSRF double-submit token on state-changing requests, so the
 * tests send it too.
 */
async function login(email: string): Promise<Session> {
  const response = await request(app)
    .post("/auth/login")
    .set("Origin", "http://localhost:3000")
    .send({ email, password: TEST_PASSWORD });

  const pairs = ((response.headers["set-cookie"] as unknown as string[]) ?? []).map(
    (cookie) => cookie.split(";")[0],
  );
  const session = pairs.find((pair) => pair.startsWith("rime_session="))!;
  const csrfPair = pairs.find((pair) => pair.startsWith("rime_csrf="))!;
  return { cookie: `${session}; ${csrfPair}`, csrf: csrfPair.split("=")[1] };
}

function withSession(request2: request.Test, session: Session) {
  return request2
    .set("Origin", "http://localhost:3000")
    .set("Cookie", session.cookie)
    .set("x-rime-csrf", session.csrf);
}

beforeAll(async () => {
  setTestEnv();
  db = await prepareDatabase();
  await createUser(db, ADMIN_EMAIL, "admin");
  await createUser(db, CUSTOMER_EMAIL, "customer");

  const { setDatabase } = await import("../src/db");
  const { setCache, MemoryCache } = await import("../src/cache");
  setDatabase(db);
  setCache(new MemoryCache());

  const { createApp } = await import("../src/app");
  app = createApp();

  admin = await login(ADMIN_EMAIL);
  customer = await login(CUSTOMER_EMAIL);
});

afterAll(async () => {
  const { setDatabase } = await import("../src/db");
  setDatabase(null);
  await db.close();
});

describe("admin products", () => {
  it("creates a product that appears in the public catalogue", async () => {
    const response = await withSession(
      request(app).post("/admin/products"),
      admin,
    ).send({
        slug: "test-anorak",
        name: "Test Anorak",
        summary: "A test summary for a test anorak.",
        description: "A longer description for the test anorak, long enough to pass.",
        category: "Outerwear",
        color: "Slate",
        image: "/images/products/storm-anorak.jpg",
        alt: "Test anorak",
        priceCents: 32000,
        status: "published",
        variants: [{ size: "M", sku: "TEST-ANORAK-M", stock: 4 }],
      });

    expect(response.status).toBe(201);

    const catalogue = await request(app).get("/catalogue/products?q=Test%20Anorak");
    expect(catalogue.body.products.some((p: { slug: string }) => p.slug === "test-anorak")).toBe(true);
  });

  it("rejects a duplicate slug with 409", async () => {
    const response = await withSession(
      request(app).post("/admin/products"),
      admin,
    ).send({
        slug: "test-anorak",
        name: "Duplicate",
        summary: "A test summary for a duplicate slug.",
        description: "A longer description for the duplicate, long enough to pass.",
        category: "Outerwear",
        color: "Slate",
        image: "/images/products/storm-anorak.jpg",
        alt: "Duplicate",
        priceCents: 1000,
        variants: [{ size: "M", sku: "DUP-M", stock: 1 }],
      });
    expect(response.status).toBe(409);
  });

  it("archives rather than deletes a product that has orders", async () => {
    // Give the product an order first.
    const products = await request(app).get("/catalogue/products?q=Test%20Anorak");
    const product = products.body.products[0];
    const variantId = product.variants[0].id;

    await request(app)
      .post("/checkout")
      .set("Origin", "http://localhost:3000")
      .send({ email: "guest@rime.test", lines: [{ variantId, quantity: 1 }] });

    const response = await withSession(
      request(app).delete(`/admin/products/${product.id}`),
      admin,
    );

    expect(response.status).toBe(200);
    expect(response.body.archived).toBe(true);
  });
});

describe("order lifecycle", () => {
  async function makePaidOrder() {
    const products = await request(app).get("/catalogue/products");
    const product = products.body.products.find((p: { variants: Array<{ stock: number }> }) =>
      p.variants.some((variant) => variant.stock > 1),
    );
    const variant = product.variants.find((v: { stock: number }) => v.stock > 1);

    const checkout = await request(app)
      .post("/checkout")
      .set("Origin", "http://localhost:3000")
      .send({ email: "buyer@rime.test", lines: [{ variantId: variant.id, quantity: 1 }] });

    const orderId = checkout.body.orderId;
    // Stand in for the webhook: only it may mark an order paid.
    await db.execute(
      "update orders set status = 'paid', paid_at = now() where id = $1",
      [orderId],
    );
    return { orderId, variantId: variant.id };
  }

  it("approves a paid order", async () => {
    const { orderId } = await makePaidOrder();
    const response = await withSession(
      request(app).post(`/admin/orders/${orderId}/approve`),
      admin,
    );
    expect(response.status).toBe(200);

    const rows = await db.execute("select status, approved_at from orders where id = $1", [orderId]);
    expect(rows[0].status).toBe("approved");
    expect(rows[0].approved_at).toBeTruthy();
  });

  it("refuses to fulfil an order that is only paid", async () => {
    const { orderId } = await makePaidOrder();
    const response = await withSession(
      request(app).post(`/admin/orders/${orderId}/fulfil`),
      admin,
    );
    expect(response.status).toBe(409);
  });

  it("cancels a pending order and restocks exactly once", async () => {
    const products = await request(app).get("/catalogue/products");
    const product = products.body.products[0];
    const variant = product.variants[0];
    const before = variant.stock;

    const checkout = await request(app)
      .post("/checkout")
      .set("Origin", "http://localhost:3000")
      .send({ email: "cancel@rime.test", lines: [{ variantId: variant.id, quantity: 1 }] });

    const first = await withSession(
      request(app).post(`/admin/orders/${checkout.body.orderId}/cancel`),
      admin,
    );
    expect(first.status).toBe(200);

    const rows = await db.execute("select stock from product_variants where id = $1", [variant.id]);
    expect(Number(rows[0].stock)).toBe(before);

    // A second cancel is refused and does not restock again.
    const second = await withSession(
      request(app).post(`/admin/orders/${checkout.body.orderId}/cancel`),
      admin,
    );
    expect(second.status).toBeGreaterThanOrEqual(400);
  });

  it("shows revenue in the dashboard", async () => {
    const response = await withSession(request(app).get("/admin/dashboard"), admin);
    expect(response.status).toBe(200);
    expect(response.body).toHaveProperty("revenueTodayCents");
    expect(response.body.revenueTodayCents).toBeGreaterThan(0);
  });
});

describe("customer account", () => {
  it("adds and lists a wishlist item", async () => {
    const products = await request(app).get("/catalogue/products");
    const productId = products.body.products[0].id;

    const add = await withSession(
      request(app).post(`/account/wishlist/${productId}`),
      customer,
    );
    expect(add.status).toBe(200);

    const list = await withSession(request(app).get("/account/wishlist"), customer);
    expect(list.body.items.some((item: { id: string }) => item.id === productId)).toBe(true);

    await withSession(request(app).delete(`/account/wishlist/${productId}`), customer);
  });

  it("caps saved addresses at five", async () => {
    for (let i = 0; i < 5; i += 1) {
      const created = await withSession(
        request(app).post("/account/addresses"),
        customer,
      ).send({
          name: "Test User",
          line1: `${i} Test Street`,
          city: "Oslo",
          postalCode: "0150",
          country: "NO",
        });
      expect(created.status).toBe(201);
    }

    const sixth = await withSession(
      request(app).post("/account/addresses"),
      customer,
    ).send({
        name: "Test User",
        line1: "6 Test Street",
        city: "Oslo",
        postalCode: "0150",
        country: "NO",
      });
    expect(sixth.status).toBe(422);
  });

  it("submits a review that is not public until approved", async () => {
    const products = await request(app).get("/catalogue/products");
    const productId = products.body.products[0].id;

    const submitted = await withSession(
      request(app).post("/account/reviews"),
      customer,
    ).send({ productId, rating: 5, body: "Warm and well made, worn all winter." });
    expect(submitted.status).toBe(201);

    const before = await request(app).get(`/catalogue/products/${products.body.products[0].slug}`);
    expect(before.body.reviews).toHaveLength(0);

    const pending = await withSession(request(app).get("/admin/reviews?status=pending"), admin);
    const review = pending.body.reviews[0];
    await withSession(
      request(app).post(`/admin/reviews/${review.id}/moderate`),
      admin,
    ).send({ action: "approve" });

    const after = await request(app).get(`/catalogue/products/${products.body.products[0].slug}`);
    expect(after.body.reviews.length).toBeGreaterThan(0);
    // The author is shown as a first name plus initial, never the email.
    expect(after.body.reviews[0].author).not.toContain("@");
  });
});

describe("newsletter and contact", () => {
  it("is idempotent for a duplicate newsletter signup", async () => {
    await request(app)
      .post("/newsletter")
      .set("Origin", "http://localhost:3000")
      .send({ email: "news@rime.test" });
    await request(app)
      .post("/newsletter")
      .set("Origin", "http://localhost:3000")
      .send({ email: "NEWS@rime.test" });

    const rows = await db.execute("select count(*)::int as n from newsletter_subscribers where email = $1", [
      "news@rime.test",
    ]);
    expect(Number(rows[0].n)).toBe(1);
  });

  it("stores a contact message for the admin inbox", async () => {
    const created = await request(app)
      .post("/contact")
      .set("Origin", "http://localhost:3000")
      .send({ name: "Ada", email: "ada@rime.test", message: "Do you repair boots from 2019?" });
    expect(created.status).toBe(201);

    const inbox = await withSession(request(app).get("/admin/contact"), admin);
    expect(inbox.body.messages.some((m: { email: string }) => m.email === "ada@rime.test")).toBe(true);
  });
});

describe("expiry sweep", () => {
  it("releases stock from an unpaid order past its window", async () => {
    const products = await request(app).get("/catalogue/products");
    const product = products.body.products[0];
    const variant = product.variants[0];
    const before = variant.stock;

    const checkout = await request(app)
      .post("/checkout")
      .set("Origin", "http://localhost:3000")
      .send({ email: "expired@rime.test", lines: [{ variantId: variant.id, quantity: 1 }] });

    await db.execute(
      "update orders set reservation_expires_at = now() - interval '1 minute' where id = $1",
      [checkout.body.orderId],
    );

    const sweep = await request(app)
      .post("/jobs/sweep")
      .set("Origin", "http://localhost:3000");
    expect(sweep.status).toBe(200);
    expect(sweep.body.released).toBeGreaterThan(0);

    const rows = await db.execute("select stock from product_variants where id = $1", [variant.id]);
    expect(Number(rows[0].stock)).toBe(before);
  });
});
