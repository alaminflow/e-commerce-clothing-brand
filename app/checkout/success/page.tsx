import type { Metadata } from "next";
import Link from "next/link";
import Stripe from "stripe";
import { ClearCart } from "@/components/clear-cart";
import { CheckIcon } from "@/components/icons";

export const metadata: Metadata = {
  title: "Order confirmed",
  robots: { index: false },
};

type SearchParams = Promise<{ session_id?: string; demo?: string }>;

export default async function SuccessPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const sessionId = params.session_id;
  const demo = params.demo === "1";
  const secret = process.env.STRIPE_SECRET_KEY;

  let session: Stripe.Checkout.Session | null = null;
  let lineItems: Stripe.LineItem[] = [];

  if (sessionId && secret) {
    try {
      const stripe = new Stripe(secret);
      session = await stripe.checkout.sessions.retrieve(sessionId, {
        expand: ["line_items"],
      });
      lineItems = session.line_items?.data ?? [];
    } catch {
      session = null;
    }
  }

  const orderNumber = session?.id
    ? `RIME-${session.id.slice(-8).toUpperCase()}`
    : demo
      ? "RIME-DEMO"
      : "RIME-PENDING";

  return (
    <div className="shell success">
      <ClearCart />
      <span className="success-mark" aria-hidden="true">
        <CheckIcon className="icon" />
      </span>

      <h1>Order confirmed.</h1>
      <p className="success-lead">
        Thank you — your order is in. We will send a confirmation and tracking
        details as soon as it leaves Oslo.
      </p>

      {demo && (
        <p className="success-note">
          <strong>Demo mode.</strong> No payment was taken. Add a Stripe secret
          key to the environment to accept real payments.
        </p>
      )}

      {!demo && !session && sessionId && (
        <p className="success-note">
          We could not load the full order details, but your payment was
          processed by Stripe. Keep the receipt from your confirmation email.
        </p>
      )}

      <div className="order-card">
        <div className="order-row">
          <span>Order</span>
          <span>{orderNumber}</span>
        </div>
        {lineItems.length > 0 &&
          lineItems.map((item) => (
            <div className="order-row" key={item.id}>
              <span>
                {item.quantity} × {item.description}
              </span>
              <span>
                {new Intl.NumberFormat("en-US", {
                  style: "currency",
                  currency: "USD",
                }).format((item.amount_total ?? 0) / 100)}
              </span>
            </div>
          ))}
        {session?.amount_total != null && (
          <div className="order-row total">
            <span>Total</span>
            <span>
              {new Intl.NumberFormat("en-US", {
                style: "currency",
                currency: "USD",
              }).format(session.amount_total / 100)}
            </span>
          </div>
        )}
        {session?.customer_details?.email && (
          <div className="order-row">
            <span>Confirmation sent to</span>
            <span>{session.customer_details.email}</span>
          </div>
        )}
        <div className="order-row">
          <span>Shipping</span>
          <span>{demo ? "Calculated at checkout" : "3–6 business days"}</span>
        </div>
      </div>

      <div className="success-actions">
        <Link href="/shop" className="button button-solid">
          Continue shopping
        </Link>
        <Link href="/" className="button">
          Back home
        </Link>
      </div>
    </div>
  );
}
