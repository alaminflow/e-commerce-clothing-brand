import { Router } from "express";
import {
  productSchema,
  discountCodeSchema,
  canTransition,
  REVENUE_STATUSES,
  LOW_STOCK_THRESHOLD,
  type DashboardSummary,
  type OrderStatus,
} from "@rime/shared";
import { releaseOrder } from "@rime/db";
import { getDatabase } from "../db";
import { sendError, sendValidationError } from "../http";
import { requireAdmin, type AuthedRequest } from "../auth/middleware";
import { invalidateCatalogue } from "./catalogue";
import { sendShipmentNotice } from "../email";
import { z } from "zod";

/**
 * Everything behind the admin gate. The role check runs on the whole router, so
 * a customer session is rejected before any handler runs, and calling the API
 * directly behaves exactly like clicking the UI.
 */

export const adminRouter: Router = Router();

adminRouter.use(requireAdmin);

async function audit(
  actorId: string,
  action: string,
  entityType: string,
  entityId: string | null,
  metadata?: Record<string, unknown>,
) {
  const db = await getDatabase();
  await db.execute(
    `insert into audit_log (actor_user_id, action, entity_type, entity_id, metadata)
     values ($1, $2, $3, $4, $5)`,
    [actorId, action, entityType, entityId, metadata ? JSON.stringify(metadata) : null],
  );
}

/* ------------------------------------------------------------------ */
/* Products                                                            */
/* ------------------------------------------------------------------ */

adminRouter.get("/products", async (_request, response) => {
  const db = await getDatabase();
  const products = await db.execute(
    "select * from products order by created_at desc",
  );
  response.json({ products: products.map(serialiseProduct) });
});

adminRouter.post("/products", async (request: AuthedRequest, response) => {
  const parsed = productSchema.safeParse(request.body);
  if (!parsed.success) return sendValidationError(response, parsed.error);
  const input = parsed.data;

  if (input.salePriceCents != null && input.salePriceCents >= input.priceCents) {
    return sendError(response, 422, "The sale price must be lower than the list price.");
  }

  const db = await getDatabase();
  const existing = await db.execute("select id from products where slug = $1", [input.slug]);
  if (existing.length > 0) return sendError(response, 409, "That slug is already in use.");

  const created = await db.execute(
    `insert into products
       (slug, name, summary, description, category, color, image, alt,
        price_cents, sale_price_cents, sale_ends_at, status, featured)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
     returning id`,
    [
      input.slug,
      input.name,
      input.summary,
      input.description,
      input.category,
      input.color,
      input.image,
      input.alt,
      input.priceCents,
      input.salePriceCents ?? null,
      input.saleEndsAt ? new Date(input.saleEndsAt) : null,
      input.status ?? "draft",
      input.featured ?? false,
    ],
  );

  const productId = String(created[0].id);
  for (const variant of input.variants) {
    await db.execute(
      `insert into product_variants (product_id, size, sku, stock)
       values ($1,$2,$3,$4)`,
      [productId, variant.size, variant.sku, variant.stock],
    );
  }

  await audit(request.user!.userId, "product.create", "product", productId, {
    slug: input.slug,
  });
  await invalidateCatalogue();

  response.status(201).json({ id: productId, slug: input.slug });
});

adminRouter.patch("/products/:id", async (request: AuthedRequest, response) => {
  const id = String(request.params.id);
  const parsed = productSchema.partial().safeParse(request.body);
  if (!parsed.success) return sendValidationError(response, parsed.error);
  const input = parsed.data;

  if (
    input.salePriceCents != null &&
    input.priceCents != null &&
    input.salePriceCents >= input.priceCents
  ) {
    return sendError(response, 422, "The sale price must be lower than the list price.");
  }

  const db = await getDatabase();
  const fields: string[] = [];
  const values: unknown[] = [];
  const map: Record<string, unknown> = {
    name: input.name,
    summary: input.summary,
    description: input.description,
    category: input.category,
    color: input.color,
    image: input.image,
    alt: input.alt,
    featured: input.featured,
    status: input.status,
  };

  for (const [column, value] of Object.entries(map)) {
    if (value === undefined) continue;
    values.push(value);
    fields.push(`${column} = $${values.length}`);
  }
  if (input.priceCents !== undefined) {
    values.push(input.priceCents);
    fields.push(`price_cents = $${values.length}`);
  }
  if (input.salePriceCents !== undefined) {
    values.push(input.salePriceCents ?? null);
    fields.push(`sale_price_cents = $${values.length}`);
  }
  if (input.saleEndsAt !== undefined) {
    values.push(input.saleEndsAt ? new Date(input.saleEndsAt) : null);
    fields.push(`sale_ends_at = $${values.length}`);
  }
  if (input.status === "archived") {
    fields.push("archived_at = coalesce(archived_at, now())");
  }
  if (fields.length === 0) return sendError(response, 422, "Nothing to update.");

  fields.push("updated_at = now()");
  values.push(id);

  const updated = await db.execute(
    `update products set ${fields.join(", ")} where id = $${values.length} returning id`,
    values,
  );
  if (updated.length === 0) return sendError(response, 404, "Product not found.");

  // Replace stock figures when variants are supplied, but never drop a
  // variant that an order might reference; only update stock in place.
  if (input.variants) {
    for (const variant of input.variants) {
      const found = await db.execute(
        "select id from product_variants where product_id = $1 and size = $2",
        [id, variant.size],
      );
      if (found.length > 0) {
        await db.execute("update product_variants set stock = $1 where id = $2", [
          variant.stock,
          String(found[0].id),
        ]);
      } else {
        await db.execute(
          `insert into product_variants (product_id, size, sku, stock)
           values ($1,$2,$3,$4)`,
          [id, variant.size, variant.sku, variant.stock],
        );
      }
    }
  }

  await audit(request.user!.userId, "product.update", "product", id);
  await invalidateCatalogue();
  response.json({ ok: true });
});

/**
 * Archiving is the safe delete. A product referenced by any order keeps its
 * row so the order's snapshot stays meaningful; a product that has never sold
 * may be removed outright.
 */
adminRouter.delete("/products/:id", async (request: AuthedRequest, response) => {
  const id = String(request.params.id);
  const db = await getDatabase();

  const referenced = await db.execute(
    "select 1 from order_items where product_id = $1 limit 1",
    [id],
  );

  if (referenced.length > 0) {
    await db.execute(
      `update products set status = 'archived', archived_at = now(), updated_at = now() where id = $1`,
      [id],
    );
    await audit(request.user!.userId, "product.archive", "product", id, {
      reason: "referenced by an order",
    });
    await invalidateCatalogue();
    return response.json({ ok: true, archived: true });
  }

  await db.execute("delete from products where id = $1", [id]);
  await audit(request.user!.userId, "product.delete", "product", id);
  await invalidateCatalogue();
  response.json({ ok: true, deleted: true });
});

/* ------------------------------------------------------------------ */
/* Orders                                                              */
/* ------------------------------------------------------------------ */

adminRouter.get("/orders", async (request, response) => {
  const status = typeof request.query.status === "string" ? request.query.status : null;
  const db = await getDatabase();

  const rows = status
    ? await db.execute(
        `select o.*, (select count(*)::int from order_items i where i.order_id = o.id) as item_count
           from orders o where status = $1 order by created_at desc limit 200`,
        [status],
      )
    : await db.execute(
        `select o.*, (select count(*)::int from order_items i where i.order_id = o.id) as item_count
           from orders o order by created_at desc limit 200`,
      );

  response.json({ orders: rows.map(serialiseOrder) });
});

adminRouter.get("/orders/:id", async (request, response) => {
  const db = await getDatabase();
  const orders = await db.execute("select * from orders where id = $1", [String(request.params.id)]);
  if (orders.length === 0) return sendError(response, 404, "Order not found.");

  const items = await db.execute(
    "select * from order_items where order_id = $1 order by product_name",
    [String(request.params.id)],
  );
  const redemptions = await db.execute(
    `select r.amount_cents, c.code
       from discount_redemptions r join discount_codes c on c.id = r.code_id
      where r.order_id = $1`,
    [String(request.params.id)],
  );

  response.json({
    order: serialiseOrder(orders[0]),
    items: items.map((item) => ({
      id: String(item.id),
      productName: String(item.product_name),
      size: String(item.size),
      quantity: Number(item.quantity),
      unitPriceCents: Number(item.unit_price_cents),
      lineTotalCents: Number(item.line_total_cents),
    })),
    discount: redemptions[0]
      ? { code: String(redemptions[0].code), amountCents: Number(redemptions[0].amount_cents) }
      : null,
  });
});

/** Moves an order along its lifecycle, enforcing the legal transitions. */
async function transition(
  request: AuthedRequest,
  id: string,
  to: OrderStatus,
  restock: boolean,
): Promise<{ ok: true } | { status: number; error: string }> {
  const db = await getDatabase();
  const rows = await db.execute("select status from orders where id = $1", [id]);
  if (rows.length === 0) return { status: 404, error: "Order not found." };

  const from = String(rows[0].status) as OrderStatus;
  if (!canTransition(from, to)) {
    return {
      status: 409,
      error: `Cannot move an order from ${from.replace("_", " ")} to ${to.replace("_", " ")}.`,
    };
  }

  if (restock) {
    const restored = await db.execute(
      "select rime_restock_order($1::uuid) as restored",
      [id],
    );
    void restored;
  }

  const stamp = `${to.replace("_", "")}At`;
  const column =
    to === "approved" ? "approved_at" : to === "fulfilled" ? "fulfilled_at" : to === "cancelled" ? "cancelled_at" : to === "refunded" ? "refunded_at" : "paid_at";

  await db.execute(
    `update orders set status = $1, ${column} = now(), updated_at = now() where id = $2`,
    [to, id],
  );

  await audit(request.user!.userId, `order.${to}`, "order", id, { from, to });
  return { ok: true };
}

adminRouter.post("/orders/:id/approve", async (request: AuthedRequest, response) => {
  const result = await transition(request, String(request.params.id), "approved", false);
  if ("error" in result) return sendError(response, result.status, result.error);
  response.json({ ok: true });
});

adminRouter.post("/orders/:id/cancel", async (request: AuthedRequest, response) => {
  const db = await getDatabase();
  const rows = await db.execute("select status from orders where id = $1", [
    String(request.params.id),
  ]);
  if (rows.length === 0) return sendError(response, 404, "Order not found.");

  const from = String(rows[0].status) as OrderStatus;

  // A pending order is released through the same idempotent function the
  // expiry job uses, so stock is restored exactly once.
  if (from === "pending_payment") {
    await releaseOrder(db, String(request.params.id));
    await audit(request.user!.userId, "order.cancelled", "order", String(request.params.id), {
      from,
      restocked: true,
    });
    return response.json({ ok: true });
  }

  const result = await transition(request, String(request.params.id), "cancelled", false);
  if ("error" in result) return sendError(response, result.status, result.error);
  response.json({ ok: true });
});

adminRouter.post("/orders/:id/fulfil", async (request: AuthedRequest, response) => {
  const result = await transition(request, String(request.params.id), "fulfilled", false);
  if ("error" in result) return sendError(response, result.status, result.error);
  await sendShipmentNotice(String(request.params.id));
  response.json({ ok: true });
});

/**
 * A refund on a fulfilled order does not restock automatically: the goods may
 * or may not come back. This endpoint is the explicit, audited restock.
 */
adminRouter.post("/orders/:id/restock", async (request: AuthedRequest, response) => {
  const db = await getDatabase();
  const restored = await db.execute(
    "select rime_restock_order($1::uuid) as restored",
    [String(request.params.id)],
  );
  const ok = Boolean(restored[0]?.restored);
  if (!ok) return sendError(response, 409, "This order has already been restocked or cannot be.");
  await audit(request.user!.userId, "order.restock", "order", String(request.params.id));
  response.json({ ok: true });
});

/* ------------------------------------------------------------------ */
/* Dashboard                                                           */
/* ------------------------------------------------------------------ */

adminRouter.get("/dashboard", async (_request, response) => {
  const db = await getDatabase();

  // Day, month and year boundaries are computed in Europe/Oslo so the numbers
  // match the operator's own calendar, not the server's UTC day.
  const monthKey = "date_trunc('month', now() at time zone 'Europe/Oslo')";
  const yearKey = "date_trunc('year', now() at time zone 'Europe/Oslo')";
  const dayKey = "date_trunc('day', now() at time zone 'Europe/Oslo')";
  const paidStatuses = REVENUE_STATUSES.map((status) => `'${status}'`).join(",");

  const totals = await db.execute(
    `select
       coalesce(sum(total_cents) filter (where (created_at at time zone 'Europe/Oslo')::date = (now() at time zone 'Europe/Oslo')::date), 0)::int as today_cents,
       coalesce(sum(total_cents) filter (where date_trunc('month', created_at at time zone 'Europe/Oslo') = ${monthKey}), 0)::int as month_cents,
       coalesce(sum(total_cents) filter (where date_trunc('year', created_at at time zone 'Europe/Oslo') = ${yearKey}), 0)::int as year_cents,
       coalesce(sum(total_cents), 0)::int as all_time_cents,
       count(*) filter (where (created_at at time zone 'Europe/Oslo')::date = (now() at time zone 'Europe/Oslo')::date)::int as orders_today,
       count(*) filter (where date_trunc('month', created_at at time zone 'Europe/Oslo') = ${monthKey})::int as orders_month,
       count(*) filter (where date_trunc('year', created_at at time zone 'Europe/Oslo') = ${yearKey})::int as orders_year
     from orders
     where status in (${paidStatuses})`,
  );
  const t = totals[0];

  const units = await db.execute(
    `select coalesce(sum(i.quantity), 0)::int as units
       from order_items i join orders o on o.id = i.order_id
      where o.status in (${paidStatuses})
        and date_trunc('month', o.created_at at time zone 'Europe/Oslo') = ${monthKey}`,
  );

  const stock = await db.execute(
    `select p.name, v.size, v.stock
       from product_variants v join products p on p.id = v.product_id
      where p.status = 'published'
      order by v.stock asc, p.name`,
  );

  const recent = await db.execute(
    `select id, order_number, email, total_cents, status, created_at
       from orders order by created_at desc limit 10`,
  );

  const top = await db.execute(
    `select i.product_name as name,
            sum(i.quantity)::int as units,
            sum(i.line_total_cents)::int as revenue
       from order_items i join orders o on o.id = i.order_id
      where o.status in (${paidStatuses})
      group by i.product_name
      order by revenue desc
      limit 5`,
  );

  const summary: DashboardSummary = {
    revenueTodayCents: Number(t.today_cents),
    revenueMonthCents: Number(t.month_cents),
    revenueYearCents: Number(t.year_cents),
    revenueAllTimeCents: Number(t.all_time_cents),
    ordersToday: Number(t.orders_today),
    ordersMonth: Number(t.orders_month),
    ordersYear: Number(t.orders_year),
    averageOrderCents:
      Number(t.orders_year) > 0
        ? Math.round(Number(t.year_cents) / Number(t.orders_year))
        : 0,
    unitsSoldMonth: Number(units[0].units),
    lowStock: stock
      .filter((row) => Number(row.stock) > 0 && Number(row.stock) <= LOW_STOCK_THRESHOLD)
      .map((row) => ({ productName: String(row.name), size: String(row.size), stock: Number(row.stock) })),
    outOfStock: stock
      .filter((row) => Number(row.stock) === 0)
      .map((row) => ({ productName: String(row.name), size: String(row.size), stock: 0 })),
    recentOrders: recent.map((row) => ({
      id: String(row.id),
      orderNumber: String(row.order_number),
      email: String(row.email),
      totalCents: Number(row.total_cents),
      status: String(row.status) as OrderStatus,
      createdAt: String(row.created_at),
    })),
    topProducts: top.map((row) => ({
      name: String(row.name),
      unitsSold: Number(row.units),
      revenueCents: Number(row.revenue),
    })),
  };

  response.json(summary);
});

/* ------------------------------------------------------------------ */
/* Reviews, discounts, newsletter, contact                             */
/* ------------------------------------------------------------------ */

adminRouter.get("/reviews", async (request, response) => {
  const status = typeof request.query.status === "string" ? request.query.status : "pending";
  const db = await getDatabase();
  const rows = await db.execute(
    `select r.*, p.name as product_name, p.slug as product_slug, u.email as author_email
       from reviews r
       join products p on p.id = r.product_id
       join users u on u.id = r.user_id
      where r.status = $1
      order by r.created_at desc`,
    [status],
  );
  response.json({
    reviews: rows.map((row) => ({
      id: String(row.id),
      productName: String(row.product_name),
      productSlug: String(row.product_slug),
      rating: Number(row.rating),
      body: String(row.body),
      authorEmail: String(row.author_email),
      createdAt: String(row.created_at),
    })),
  });
});

adminRouter.post("/reviews/:id/moderate", async (request: AuthedRequest, response) => {
  const body = z.object({ action: z.enum(["approve", "reject"]) }).safeParse(request.body);
  if (!body.success) return sendValidationError(response, body.error);

  const db = await getDatabase();
  await db.execute(
    "update reviews set status = $1, moderated_at = now() where id = $2",
    [body.data.action === "approve" ? "approved" : "rejected", String(request.params.id)],
  );
  await audit(request.user!.userId, `review.${body.data.action}`, "review", String(request.params.id));
  response.json({ ok: true });
});

adminRouter.get("/discounts", async (_request, response) => {
  const db = await getDatabase();
  const rows = await db.execute("select * from discount_codes order by created_at desc");
  response.json({
    codes: rows.map((row) => ({
      id: String(row.id),
      code: String(row.code),
      kind: row.kind,
      value: Number(row.value),
      minSubtotalCents: row.min_subtotal_cents == null ? null : Number(row.min_subtotal_cents),
      expiresAt: row.expires_at == null ? null : String(row.expires_at),
      usageLimit: row.usage_limit == null ? null : Number(row.usage_limit),
      usageCount: Number(row.usage_count),
      active: Boolean(row.active),
    })),
  });
});

adminRouter.post("/discounts", async (request: AuthedRequest, response) => {
  const parsed = discountCodeSchema.safeParse(request.body);
  if (!parsed.success) return sendValidationError(response, parsed.error);
  const input = parsed.data;

  const db = await getDatabase();
  try {
    const created = await db.execute(
      `insert into discount_codes
         (code, kind, value, min_subtotal_cents, expires_at, usage_limit, active)
       values ($1,$2,$3,$4,$5,$6,$7) returning id`,
      [
        input.code.toUpperCase(),
        input.kind,
        input.value,
        input.minSubtotalCents ?? null,
        input.expiresAt ? new Date(input.expiresAt) : null,
        input.usageLimit ?? null,
        input.active ?? true,
      ],
    );
    await audit(request.user!.userId, "discount.create", "discount", String(created[0].id), {
      code: input.code,
    });
    response.status(201).json({ id: String(created[0].id) });
  } catch {
    sendError(response, 409, "That code already exists.");
  }
});

adminRouter.delete("/discounts/:id", async (request: AuthedRequest, response) => {
  const db = await getDatabase();
  await db.execute("delete from discount_codes where id = $1", [String(request.params.id)]);
  await audit(request.user!.userId, "discount.delete", "discount", String(request.params.id));
  response.json({ ok: true });
});

adminRouter.get("/newsletter", async (_request, response) => {
  const db = await getDatabase();
  const rows = await db.execute(
    "select email, created_at from newsletter_subscribers order by created_at desc",
  );
  const csv = ["email,subscribed_at"]
    .concat(rows.map((row) => `${row.email},${row.created_at}`))
    .join("\n");
  response.json({
    count: rows.length,
    subscribers: rows.map((row) => ({
      email: String(row.email),
      createdAt: String(row.created_at),
    })),
    csv,
  });
});

adminRouter.get("/contact", async (request, response) => {
  const unreadOnly = request.query.unread === "1";
  const db = await getDatabase();
  const rows = unreadOnly
    ? await db.execute("select * from contact_messages where read_at is null order by created_at desc")
    : await db.execute("select * from contact_messages order by created_at desc");
  response.json({
    messages: rows.map((row) => ({
      id: String(row.id),
      name: String(row.name),
      email: String(row.email),
      message: String(row.message),
      createdAt: String(row.created_at),
      readAt: row.read_at == null ? null : String(row.read_at),
    })),
  });
});

adminRouter.post("/contact/:id/read", async (request: AuthedRequest, response) => {
  const db = await getDatabase();
  await db.execute("update contact_messages set read_at = now() where id = $1", [
    String(request.params.id),
  ]);
  response.json({ ok: true });
});

/* ------------------------------------------------------------------ */
/* Serialisers                                                         */
/* ------------------------------------------------------------------ */

function serialiseProduct(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    slug: String(row.slug),
    name: String(row.name),
    summary: String(row.summary),
    description: String(row.description),
    category: String(row.category),
    color: String(row.color),
    image: String(row.image),
    alt: String(row.alt),
    priceCents: Number(row.price_cents),
    salePriceCents: row.sale_price_cents == null ? null : Number(row.sale_price_cents),
    status: String(row.status),
    featured: Boolean(row.featured),
    createdAt: String(row.created_at),
  };
}

function serialiseOrder(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    orderNumber: String(row.order_number),
    email: String(row.email),
    customerName: row.customer_name == null ? null : String(row.customer_name),
    status: String(row.status),
    subtotalCents: Number(row.subtotal_cents),
    shippingCents: Number(row.shipping_cents),
    discountCents: Number(row.discount_cents),
    pointsDiscountCents: Number(row.points_discount_cents),
    totalCents: Number(row.total_cents),
    itemCount: row.item_count == null ? undefined : Number(row.item_count),
    createdAt: String(row.created_at),
    paidAt: row.paid_at == null ? null : String(row.paid_at),
    approvedAt: row.approved_at == null ? null : String(row.approved_at),
    fulfilledAt: row.fulfilled_at == null ? null : String(row.fulfilled_at),
    cancelledAt: row.cancelled_at == null ? null : String(row.cancelled_at),
  };
}
