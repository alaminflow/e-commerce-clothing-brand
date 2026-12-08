import { Router } from "express";
import { addressSchema, reviewSchema } from "@rime/shared";
import { z } from "zod";
import { getDatabase } from "../db";
import { sendError, sendValidationError } from "../http";
import { requireUser, verifyCsrf, type AuthedRequest } from "../auth/middleware";
import { displayName } from "./catalogue";

/**
 * A customer's own data: profile, orders, wishlist, saved addresses, loyalty
 * and reviews.
 *
 * Every query is scoped by the signed-in user's id, so one account can never
 * read or change another account's rows.
 */

export const accountRouter: Router = Router();

accountRouter.use(requireUser);
accountRouter.use(verifyCsrf);

/* Profile ---------------------------------------------------------------- */

accountRouter.get("/", async (request: AuthedRequest, response) => {
  const db = await getDatabase();
  const rows = await db.execute(
    "select id, email, role, first_name, last_name, created_at from users where id = $1",
    [request.user!.userId],
  );
  if (rows.length === 0) return sendError(response, 404, "Account not found.");
  const user = rows[0];

  const balance = await db.execute(
    "select coalesce(sum(points), 0)::int as balance from loyalty_ledger where user_id = $1",
    [request.user!.userId],
  );

  response.json({
    user: {
      id: String(user.id),
      email: String(user.email),
      role: String(user.role),
      firstName: user.first_name ?? null,
      lastName: user.last_name ?? null,
      createdAt: String(user.created_at),
    },
    pointsBalance: Number(balance[0].balance),
  });
});

accountRouter.patch("/profile", async (request: AuthedRequest, response) => {
  const body = z
    .object({
      firstName: z.string().trim().max(120).optional(),
      lastName: z.string().trim().max(120).optional(),
    })
    .safeParse(request.body);
  if (!body.success) return sendValidationError(response, body.error);

  const db = await getDatabase();
  // Only the profile is written. Past orders keep the customer name they were
  // placed with, so editing your name never rewrites history.
  await db.execute("update users set first_name = $1, last_name = $2 where id = $3", [
    body.data.firstName ?? null,
    body.data.lastName ?? null,
    request.user!.userId,
  ]);
  response.json({ ok: true });
});

/* Orders ---------------------------------------------------------------- */

accountRouter.get("/orders", async (request: AuthedRequest, response) => {
  const db = await getDatabase();
  const rows = await db.execute(
    "select id, order_number, status, total_cents, created_at, paid_at, fulfilled_at from orders where user_id = $1 order by created_at desc",
    [request.user!.userId],
  );
  response.json({
    orders: rows.map((row) => ({
      id: String(row.id),
      orderNumber: String(row.order_number),
      status: String(row.status),
      totalCents: Number(row.total_cents),
      createdAt: String(row.created_at),
      paidAt: row.paid_at == null ? null : String(row.paid_at),
      fulfilledAt: row.fulfilled_at == null ? null : String(row.fulfilled_at),
    })),
  });
});

accountRouter.get("/orders/:id", async (request: AuthedRequest, response) => {
  const db = await getDatabase();
  const orders = await db.execute(
    "select * from orders where id = $1 and user_id = $2",
    [request.params.id, request.user!.userId],
  );
  // A row belonging to someone else returns 404, not 403, so the id space
  // cannot be probed.
  if (orders.length === 0) return sendError(response, 404, "Order not found.");

  const items = await db.execute(
    "select product_name, size, quantity, line_total_cents from order_items where order_id = $1",
    [request.params.id],
  );
  response.json({
    order: {
      id: String(orders[0].id),
      orderNumber: String(orders[0].order_number),
      status: String(orders[0].status),
      totalCents: Number(orders[0].total_cents),
      createdAt: String(orders[0].created_at),
      items: items.map((item) => ({
        productName: String(item.product_name),
        size: String(item.size),
        quantity: Number(item.quantity),
        lineTotalCents: Number(item.line_total_cents),
      })),
    },
  });
});

/* Wishlist -------------------------------------------------------------- */

accountRouter.get("/wishlist", async (request: AuthedRequest, response) => {
  const db = await getDatabase();
  const rows = await db.execute(
    `select p.id, p.slug, p.name, p.image, p.alt, p.price_cents, p.sale_price_cents,
            (select coalesce(sum(v.stock), 0)::int from product_variants v where v.product_id = p.id) as total_stock
       from wishlist_items w join products p on p.id = w.product_id
      where w.user_id = $1 order by w.created_at desc`,
    [request.user!.userId],
  );
  response.json({
    items: rows.map((row) => ({
      id: String(row.id),
      slug: String(row.slug),
      name: String(row.name),
      image: String(row.image),
      alt: String(row.alt),
      priceCents: Number(row.price_cents),
      salePriceCents: row.sale_price_cents == null ? null : Number(row.sale_price_cents),
      inStock: Number(row.total_stock) > 0,
    })),
  });
});

accountRouter.post("/wishlist/:productId", async (request: AuthedRequest, response) => {
  const db = await getDatabase();
  await db.execute(
    `insert into wishlist_items (user_id, product_id) values ($1, $2)
     on conflict (user_id, product_id) do nothing`,
    [request.user!.userId, request.params.productId],
  );
  response.json({ ok: true });
});

accountRouter.delete("/wishlist/:productId", async (request: AuthedRequest, response) => {
  const db = await getDatabase();
  await db.execute("delete from wishlist_items where user_id = $1 and product_id = $2", [
    request.user!.userId,
    request.params.productId,
  ]);
  response.json({ ok: true });
});

/* Addresses ------------------------------------------------------------- */

accountRouter.get("/addresses", async (request: AuthedRequest, response) => {
  const db = await getDatabase();
  const rows = await db.execute(
    "select * from addresses where user_id = $1 order by is_default desc, created_at desc",
    [request.user!.userId],
  );
  response.json({ addresses: rows.map(serialiseAddress) });
});

accountRouter.post("/addresses", async (request: AuthedRequest, response) => {
  const parsed = addressSchema.safeParse(request.body);
  if (!parsed.success) return sendValidationError(response, parsed.error);
  const input = parsed.data;

  const db = await getDatabase();
  const count = await db.execute(
    "select count(*)::int as n from addresses where user_id = $1",
    [request.user!.userId],
  );
  if (Number(count[0].n) >= 5) {
    return sendError(response, 422, "You can save up to five addresses.");
  }

  if (input.isDefault) {
    await db.execute("update addresses set is_default = false where user_id = $1", [
      request.user!.userId,
    ]);
  }

  const created = await db.execute(
    `insert into addresses
       (user_id, name, line1, line2, city, region, postal_code, country, phone, is_default)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) returning id`,
    [
      request.user!.userId,
      input.name,
      input.line1,
      input.line2 ?? null,
      input.city,
      input.region ?? null,
      input.postalCode,
      input.country.toUpperCase(),
      input.phone ?? null,
      input.isDefault ?? false,
    ],
  );
  response.status(201).json({ id: String(created[0].id) });
});

accountRouter.delete("/addresses/:id", async (request: AuthedRequest, response) => {
  const db = await getDatabase();
  await db.execute("delete from addresses where id = $1 and user_id = $2", [
    request.params.id,
    request.user!.userId,
  ]);
  response.json({ ok: true });
});

/* Loyalty --------------------------------------------------------------- */

accountRouter.get("/loyalty", async (request: AuthedRequest, response) => {
  const db = await getDatabase();
  const rows = await db.execute(
    "select kind, points, order_id, created_at from loyalty_ledger where user_id = $1 order by created_at desc",
    [request.user!.userId],
  );
  const balance = rows.reduce((sum, row) => sum + Number(row.points), 0);
  response.json({
    balance,
    entries: rows.map((row) => ({
      kind: String(row.kind),
      points: Number(row.points),
      orderId: row.order_id == null ? null : String(row.order_id),
      createdAt: String(row.created_at),
    })),
  });
});

/* Reviews --------------------------------------------------------------- */

accountRouter.post("/reviews", async (request: AuthedRequest, response) => {
  const parsed = reviewSchema.safeParse(request.body);
  if (!parsed.success) return sendValidationError(response, parsed.error);
  const input = parsed.data;

  const db = await getDatabase();
  const existing = await db.execute(
    "select id from reviews where user_id = $1 and product_id = $2",
    [request.user!.userId, input.productId],
  );
  if (existing.length > 0) {
    return sendError(response, 409, "You have already reviewed this piece.");
  }

  try {
    await db.execute(
      `insert into reviews (user_id, product_id, rating, body, status)
       values ($1, $2, $3, $4, 'pending')`,
      [request.user!.userId, input.productId, input.rating, input.body],
    );
  } catch {
    return sendError(response, 422, "That product does not exist.");
  }
  response.status(201).json({ ok: true, pending: true });
});

accountRouter.get("/reviews", async (request: AuthedRequest, response) => {
  const db = await getDatabase();
  const rows = await db.execute(
    `select r.*, p.name as product_name, u.first_name, u.last_name
       from reviews r join products p on p.id = r.product_id
       join users u on u.id = r.user_id
      where r.user_id = $1 order by r.created_at desc`,
    [request.user!.userId],
  );
  response.json({
    reviews: rows.map((row) => ({
      id: String(row.id),
      productName: String(row.product_name),
      rating: Number(row.rating),
      body: String(row.body),
      status: String(row.status),
      author: displayName(row.first_name, row.last_name),
      createdAt: String(row.created_at),
    })),
  });
});

function serialiseAddress(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    name: String(row.name),
    line1: String(row.line1),
    line2: row.line2 == null ? null : String(row.line2),
    city: String(row.city),
    region: row.region == null ? null : String(row.region),
    postalCode: String(row.postal_code),
    country: String(row.country),
    phone: row.phone == null ? null : String(row.phone),
    isDefault: Boolean(row.is_default),
  };
}
