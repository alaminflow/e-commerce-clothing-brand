"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useCart } from "@/lib/cart";
import { formatPrice, FREE_SHIPPING_THRESHOLD_CENTS } from "@rime/shared";
import { ArrowIcon } from "@/components/icons";

/**
 * The checkout form.
 *
 * It collects the delivery email and an optional name, then asks the API to
 * create the order and a Stripe session. The amount shown here is a preview;
 * the server computes the real total from the database.
 */
export default function CheckoutPage() {
  const { lines, subtotal, clear } = useCart();
  const router = useRouter();
  const [form, setForm] = useState({ email: "", customerName: "", discountCode: "" });
  const [discount, setDiscount] = useState<{ amountCents: number; code: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const shipping = subtotal >= FREE_SHIPPING_THRESHOLD_CENTS ? 0 : 1500;
  const total = subtotal + shipping - (discount?.amountCents ?? 0);

  async function applyDiscount() {
    if (!form.discountCode) return;
    const response = await fetch("/api/proxy/checkout/discount", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: form.discountCode }),
    });
    const data = (await response.json()) as {
      code?: string;
      kind?: string;
      value?: number;
      error?: string;
    };
    if (!response.ok) {
      setError(data.error ?? "That code is not valid.");
      setDiscount(null);
      return;
    }
    // Preview the discount; the server recomputes the exact amount on submit.
    const amount =
      data.kind === "percent"
        ? Math.floor((subtotal * Math.min(Number(data.value), 100)) / 100)
        : Math.min(Number(data.value), subtotal);
    setDiscount({ amountCents: amount, code: String(data.code) });
    setError(null);
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (lines.length === 0) {
      setError("Your bag is empty.");
      return;
    }
    setSending(true);
    setError(null);

    try {
      const response = await fetch("/api/proxy/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: form.email,
          customerName: form.customerName || undefined,
          discountCode: discount?.code,
          lines: lines.map((line) => ({ variantId: line.variantId, quantity: line.quantity })),
        }),
      });
      const data = (await response.json()) as {
        url?: string;
        redirectUrl?: string;
        error?: string;
      };
      if (!response.ok) throw new Error(data.error ?? "Checkout could not be started.");

      clear();
      if (data.url) {
        window.location.assign(data.url);
        return;
      }
      router.push(data.redirectUrl ?? "/checkout/success");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Checkout could not be started.");
      setSending(false);
    }
  }

  if (lines.length === 0) {
    return (
      <div className="shell checkout-page">
        <h1>Checkout</h1>
        <p className="legal-lead">Your bag is empty.</p>
        <Link href="/shop" className="button button-solid" style={{ marginTop: 24 }}>
          Browse the collection
          <ArrowIcon className="icon-sm" />
        </Link>
      </div>
    );
  }

  return (
    <div className="shell checkout-page">
      <h1>Checkout</h1>
      <div className="checkout-grid">
        <form className="checkout-form" onSubmit={submit}>
          <h2>Contact</h2>
          <label>
            <span>Email</span>
            <input
              type="email"
              required
              autoComplete="email"
              value={form.email}
              onChange={(event) => setForm({ ...form, email: event.target.value })}
            />
          </label>
          <label>
            <span>Name (optional)</span>
            <input
              autoComplete="name"
              value={form.customerName}
              onChange={(event) => setForm({ ...form, customerName: event.target.value })}
            />
          </label>

          <h2>Discount</h2>
          <div className="checkout-discount">
            <input
              placeholder="Discount code"
              value={form.discountCode}
              onChange={(event) => setForm({ ...form, discountCode: event.target.value.toUpperCase() })}
            />
            <button type="button" className="link-quiet" onClick={applyDiscount}>
              Apply
            </button>
          </div>
          {discount && (
            <p className="checkout-note">
              {discount.code} applied — {formatPrice(discount.amountCents)} off.
            </p>
          )}

          <p className="checkout-note">
            Delivery address is collected by Stripe on the next step. Card details never
            touch our servers.
          </p>

          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}

          <button type="submit" className="button button-solid button-block" disabled={sending}>
            {sending ? "Starting checkout…" : `Pay ${formatPrice(Math.max(0, total))}`}
            {!sending && <ArrowIcon className="icon-sm" />}
          </button>
        </form>

        <aside className="checkout-summary">
          <h2>Your bag</h2>
          <ul>
            {lines.map((line) => (
              <li key={line.variantId}>
                <span>
                  {line.name} · {line.size} × {line.quantity}
                </span>
                <span>{formatPrice(line.unitPriceCents * line.quantity)}</span>
              </li>
            ))}
          </ul>
          <dl>
            <div>
              <dt>Subtotal</dt>
              <dd>{formatPrice(subtotal)}</dd>
            </div>
            <div>
              <dt>Shipping</dt>
              <dd>{shipping === 0 ? "Free" : formatPrice(shipping)}</dd>
            </div>
            {discount && (
              <div>
                <dt>Discount</dt>
                <dd>−{formatPrice(discount.amountCents)}</dd>
              </div>
            )}
            <div className="checkout-total">
              <dt>Total</dt>
              <dd>{formatPrice(Math.max(0, total))}</dd>
            </div>
          </dl>
          <p className="checkout-note">
            The final total is recalculated by the server when the order is created.
          </p>
        </aside>
      </div>
    </div>
  );
}
