import { Router } from "express";
import Stripe from "stripe";
import { z } from "zod";
import { checkout, CheckoutError } from "@rime/db";
import { checkoutSchema } from "@rime/shared";
import { getDatabase } from "../db";
import { sendError, sendValidationError } from "../http";
import { loadUser, verifyCsrf, type AuthedRequest } from "../auth/middleware";
import { getCache } from "../cache";

/**
 * Checkout.
 *
 * The browser sends variant ids and quantities only. Prices, stock and the
 * total are all computed server-side inside the atomic checkout function, so a
 * tampered request cannot change what is charged.
 *
 * With no Stripe key the flow runs in demo mode: the order is created and
 * reserved so it can be reviewed, but no money moves and the order is not paid.
 */

export const checkoutRouter: Router = Router();

checkoutRouter.use(verifyCsrf);

function orderNumber(): string {
  const stamp = Date.now().toString(36).toUpperCase().slice(-6);
  const random = Math.random().toString(36).toUpperCase().slice(2, 6);
  return `RIME-${stamp}${random}`;
}

checkoutRouter.post("/", async (request: AuthedRequest, response) => {
  const parsed = checkoutSchema.safeParse(request.body);
  if (!parsed.success) return sendValidationError(response, parsed.error);

  const db = await getDatabase();
  const number = orderNumber();

  // A signed-in customer's basket is attached to their account so it appears
  // in their order history. Guests are stored with no user id.
  const userId = request.user?.role === "customer" ? request.user.userId : null;

  // Only a signed-in customer can spend points, and only their own.
  const redeemPoints =
    userId && parsed.data.redeemPoints ? parsed.data.redeemPoints : 0;

  let result;
  try {
    result = await checkout(db, {
      orderNumber: number,
      email: parsed.data.email,
      customerName: parsed.data.customerName ?? null,
      userId,
      discountCode: parsed.data.discountCode ?? null,
      redeemPoints,
      lines: parsed.data.lines,
    });
  } catch (error) {
    if (error instanceof CheckoutError) {
      const status = error.reason === "stock" ? 409 : 422;
      return sendError(response, status, error.message, { reason: error.reason });
    }
    throw error;
  }

  // Save the shipping address as a snapshot on the order.
  if (parsed.data.address) {
    const address = parsed.data.address;
    const inserted = await db.execute(
      `insert into addresses (user_id, order_id, name, line1, line2, city, region, postal_code, country, phone)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) returning id`,
      [
        userId,
        result.orderId,
        address.name,
        address.line1,
        address.line2 ?? null,
        address.city,
        address.region ?? null,
        address.postalCode,
        address.country,
        address.phone ?? null,
      ],
    );
    await db.execute("update orders set shipping_address_id = $1 where id = $2", [
      String(inserted[0].id),
      result.orderId,
    ]);
  }

  const secret = process.env.STRIPE_SECRET_KEY;

  // Demo mode: no key configured. The order exists but is not paid.
  if (!secret) {
    return response.json({
      orderId: result.orderId,
      orderNumber: result.orderNumber,
      totalCents: result.totalCents,
      demo: true,
      redirectUrl: `/checkout/success?order=${encodeURIComponent(result.orderNumber)}&demo=1`,
    });
  }

  const stripe = new Stripe(secret);
  const origin =
    request.headers.origin ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    "http://localhost:3000";

  // The order already exists and holds its stock. The Stripe session links
  // back to it by order number, and the webhook is what marks it paid.
  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    customer_email: parsed.data.email,
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: "usd",
          unit_amount: result.totalCents,
          product_data: {
            name: `Rime order ${result.orderNumber}`,
            description: `${parsed.data.lines.length} item(s)`,
          },
        },
      },
    ],
    shipping_address_collection: {
      allowed_countries: ["US", "CA", "GB", "NO", "SE", "DK", "DE", "FR", "NL", "AU"],
    },
    success_url: `${origin}/checkout/success?order=${encodeURIComponent(result.orderNumber)}`,
    cancel_url: `${origin}/checkout?cancelled=1`,
    metadata: { orderId: result.orderId, orderNumber: result.orderNumber },
  });

  if (!session.url) {
    return sendError(response, 502, "Stripe did not return a checkout URL.");
  }

  await db.execute(
    "update orders set stripe_session_id = $1, updated_at = now() where id = $2",
    [session.id, result.orderId],
  );

  return response.json({
    orderId: result.orderId,
    orderNumber: result.orderNumber,
    totalCents: result.totalCents,
    url: session.url,
  });
});

/** Validates a discount code without creating an order, so the cart can show
 *  the discount before the customer commits. */
checkoutRouter.post("/discount", async (request, response) => {
  const body = z.object({ code: z.string().min(1).max(64) }).safeParse(request.body);
  if (!body.success) return sendValidationError(response, body.error);

  // Light rate limit: code guessing is cheap otherwise.
  const cache = getCache();
  const key = `discount:lookup:${request.ip ?? "unknown"}`;
  const attempts = await cache.increment(key, 60);
  if (attempts > 20) {
    return sendError(response, 429, "Too many attempts. Try again in a minute.");
  }

  const db = await getDatabase();
  const rows = await db.execute(
    `select code, kind, value, min_subtotal_cents, expires_at, usage_limit, usage_count, active
       from discount_codes where lower(code) = lower($1)`,
    [body.data.code],
  );
  const code = rows[0];
  if (!code || !code.active) return sendError(response, 404, "That code is not valid.");

  if (code.expires_at && new Date(String(code.expires_at)) <= new Date()) {
    return sendError(response, 422, "That code has expired.");
  }
  if (code.usage_limit != null && Number(code.usage_count) >= Number(code.usage_limit)) {
    return sendError(response, 422, "That code has been used up.");
  }

  response.json({
    code: String(code.code),
    kind: code.kind,
    value: Number(code.value),
    minSubtotalCents: code.min_subtotal_cents == null ? null : Number(code.min_subtotal_cents),
  });
});
