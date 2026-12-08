import type { Metadata } from "next";
import Link from "next/link";
import { ClearCart } from "@/components/clear-cart";
import { CheckIcon } from "@/components/icons";

export const metadata: Metadata = {
  title: "Order received",
  robots: { index: false },
};

type SearchParams = Promise<{ order?: string }>;

/**
 * Confirmation page. It only ever displays what the API already recorded.
 * It never marks an order paid: the Stripe webhook is the single source of
 * truth for payment, so a customer loading this page cannot change an order.
 */
export default async function SuccessPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const orderNumber = typeof params.order === "string" ? params.order : null;

  return (
    <div className="shell success">
      <ClearCart />
      <span className="success-mark" aria-hidden="true">
        <CheckIcon className="icon" />
      </span>

      <h1>Thanks — we have your order.</h1>
      <p className="success-lead">
        {orderNumber
          ? `Your order ${orderNumber} is confirmed. We will email you a receipt and again when it leaves Oslo.`
          : "Your order is confirmed. We will email you a receipt and again when it leaves Oslo."}
      </p>

      <p className="success-note">
        If the payment page was closed before finishing, no charge was made and the
        items in your bag were released automatically within thirty minutes.
      </p>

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
