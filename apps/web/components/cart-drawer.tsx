"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCart } from "@/lib/cart";
import { formatPrice, FREE_SHIPPING_THRESHOLD_CENTS } from "@rime/shared";
import { ArrowIcon, CloseIcon, LockIcon, MinusIcon, PlusIcon } from "@/components/icons";
import type { ProductView } from "@rime/shared";
import { useState } from "react";

/**
 * The bag.
 *
 * Adding an item opens it. Checkout sends only variant ids and quantities; the
 * API recomputes the total, so nothing here decides what is charged.
 */
export function CartDrawer() {
  const { lines, subtotal, isOpen, closeCart, setQty, remove, count } = useCart();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  const remaining = Math.max(0, FREE_SHIPPING_THRESHOLD_CENTS - subtotal);
  const progress = Math.min(100, Math.round((subtotal / FREE_SHIPPING_THRESHOLD_CENTS) * 100));

  async function checkout() {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/proxy/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: "",
          lines: lines.map((line) => ({ variantId: line.variantId, quantity: line.quantity })),
        }),
      });
      const data = (await response.json()) as { url?: string; redirectUrl?: string; error?: string };
      if (!response.ok) throw new Error(data.error ?? "Checkout could not be started.");
      if (data.url) {
        window.location.assign(data.url);
        return;
      }
      // Demo mode returns a local confirmation path.
      closeCart();
      router.push(data.redirectUrl ?? "/checkout/success");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className={`cart-drawer${isOpen ? " is-open" : ""}`} role="dialog" aria-modal="true" aria-labelledby="bag-title">
      <button
        type="button"
        className="cart-scrim"
        aria-label="Close bag"
        tabIndex={isOpen ? 0 : -1}
        onClick={closeCart}
      />
      <aside className="cart-sheet">
        <header className="cart-head">
          <h2 id="bag-title">
            Your bag <span>({count})</span>
          </h2>
          <button type="button" className="icon-button" onClick={closeCart} aria-label="Close bag">
            <CloseIcon className="icon" />
          </button>
        </header>

        {lines.length === 0 ? (
          <div className="cart-empty">
            <p>Your bag is empty.</p>
            <Link href="/shop" className="button button-outline" onClick={closeCart}>
              Browse the collection
              <ArrowIcon className="icon-sm" />
            </Link>
          </div>
        ) : (
          <>
            <div className="shipping-meter">
              <p>
                {remaining > 0
                  ? `You're ${formatPrice(remaining)} from free shipping`
                  : "Free shipping applied"}
              </p>
              <div className="meter-track">
                <span style={{ width: `${progress}%` }} />
              </div>
            </div>

            <ul className="cart-lines">
              {lines.map((line) => (
                <li key={line.variantId} className="cart-line">
                  <Link
                    href={`/product/${line.slug}`}
                    className="cart-line-image"
                    onClick={closeCart}
                  >
                    <Image
                      src={line.image}
                      alt={line.name}
                      width={140}
                      height={175}
                      sizes="86px"
                    />
                  </Link>
                  <div className="cart-line-body">
                    <div className="cart-line-top">
                      <div>
                        <Link href={`/product/${line.slug}`} onClick={closeCart}>
                          {line.name}
                        </Link>
                        <p className="cart-line-meta">
                          {line.color} · Size {line.size}
                        </p>
                      </div>
                      <p className="cart-line-price">
                        {formatPrice(line.unitPriceCents * line.quantity)}
                      </p>
                    </div>
                    <div className="cart-line-bottom">
                      <div className="qty" aria-label={`Quantity for ${line.name}`}>
                        <button
                          type="button"
                          onClick={() => setQty(line.variantId, line.quantity - 1)}
                          aria-label="Decrease quantity"
                        >
                          <MinusIcon className="icon-xs" />
                        </button>
                        <span aria-live="polite">{line.quantity}</span>
                        <button
                          type="button"
                          onClick={() => setQty(line.variantId, line.quantity + 1)}
                          aria-label="Increase quantity"
                        >
                          <PlusIcon className="icon-xs" />
                        </button>
                      </div>
                      <button
                        type="button"
                        className="link-quiet"
                        onClick={() => remove(line.variantId)}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>

            <div className="cart-foot">
              <div className="cart-subtotal">
                <span>Subtotal</span>
                <span>{formatPrice(subtotal)}</span>
              </div>
              <p className="cart-tax">Shipping is free over $200. Tax is included at checkout.</p>
              {error && (
                <p className="form-error" role="alert">
                  {error}
                </p>
              )}
              <button
                type="button"
                className="button button-solid button-block"
                onClick={checkout}
                disabled={loading}
              >
                {loading ? "Starting checkout…" : "Checkout"}
                {!loading && <ArrowIcon className="icon-sm" />}
              </button>
              <p className="cart-secure">
                <LockIcon className="icon-xs" />
                Secure checkout powered by Stripe
              </p>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}

export type { ProductView };
