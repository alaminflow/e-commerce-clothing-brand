import express, { Router } from "express";
import Stripe from "stripe";
import { getDatabase } from "../db";
import { sendError } from "../http";
import { sendOrderConfirmation } from "../email";

/**
 * The Stripe webhook is the only thing that may mark an order paid.
 *
 * It is mounted before the JSON body parser and reads the raw body, because a
 * signature can only be verified against the exact bytes Stripe sent.
 *
 * Two properties matter here:
 *   - a replayed event must not change anything twice (the status transition
 *     is guarded by the current status, and the email outbox has a unique key);
 *   - an event that arrives after a later state must not move the order
 *     backwards.
 */

export const webhookRouter: Router = Router();

webhookRouter.post(
  "/stripe",
  express.raw({ type: "application/json" }),
  async (request, response) => {
    const secret = process.env.STRIPE_SECRET_KEY;
    const signingSecret = process.env.STRIPE_WEBHOOK_SECRET;

    if (!secret || !signingSecret) {
      return sendError(response, 503, "Webhook is not configured.");
    }

    const stripe = new Stripe(secret);
    const signature = request.headers["stripe-signature"];

    let event: Stripe.Event;
    try {
      event = stripe.webhooks.constructEvent(
        request.body,
        String(signature ?? ""),
        signingSecret,
      );
    } catch (error) {
      console.error("Stripe signature rejected", error);
      return sendError(response, 400, "Invalid signature.");
    }

    const db = await getDatabase();

    if (event.type === "checkout.session.completed") {
      const session = event.data.object as Stripe.Checkout.Session;
      const orderId = session.metadata?.orderId;
      if (!orderId) return response.json({ received: true, ignored: "no order id" });

      // Idempotent: only a pending order moves to paid. A replay finds it
      // already paid and does nothing.
      const updated = await db.execute(
        `update orders
            set status = 'paid', paid_at = now(), updated_at = now(),
                stripe_payment_intent_id = $1
          where id = $2 and status = 'pending_payment'
          returning id`,
        [typeof session.payment_intent === "string" ? session.payment_intent : null, orderId],
      );

      if (updated.length > 0) {
        await sendOrderConfirmation(orderId);
      }

      return response.json({ received: true });
    }

    if (event.type === "charge.refunded" || event.type === "refund.created") {
      const object = event.data.object as { payment_intent?: string; amount?: number; amount_refunded?: number };
      const paymentIntent =
        typeof object.payment_intent === "string" ? object.payment_intent : null;
      const refunded = Number(object.amount_refunded ?? object.amount ?? 0);

      if (paymentIntent) {
        await db.execute(
          `update orders
              set status = 'refunded',
                  refunded_at = now(),
                  refunded_cents = $1,
                  updated_at = now()
            where stripe_payment_intent_id = $2
              and status in ('paid', 'approved', 'fulfilled')`,
          [refunded, paymentIntent],
        );
      }
      return response.json({ received: true });
    }

    // Everything else is acknowledged so Stripe stops retrying.
    response.json({ received: true, ignored: event.type });
  },
);
