"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useCart } from "@/lib/cart";
import { getProduct } from "@/lib/products";
import { FREE_SHIPPING_THRESHOLD, formatPrice } from "@/lib/format";
import { ArrowIcon, CloseIcon, LockIcon, MinusIcon, PlusIcon } from "@/components/icons";

export function CartDrawer() {
  const { lines, subtotal, isOpen, closeCart, setQty, remove } = useCart();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen) {
      if (!dialog.open) dialog.showModal();
      return;
    }

    if (dialog.open) {
      const timer = window.setTimeout(() => dialog.close(), 400);
      return () => window.clearTimeout(timer);
    }
  }, [isOpen]);

  const remaining = Math.max(0, FREE_SHIPPING_THRESHOLD - subtotal);
  const progress = Math.min(100, Math.round((subtotal / FREE_SHIPPING_THRESHOLD) * 100));

  async function checkout() {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: lines.map((line) => ({ slug: line.slug, size: line.size, qty: line.qty })),
        }),
      });
      const data = (await response.json()) as { url?: string; error?: string };
      if (!response.ok || !data.url) {
        throw new Error(data.error || "Checkout could not be started.");
      }
      window.location.assign(data.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Try again.");
      setLoading(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className={`cart-dialog${isOpen ? " is-open" : ""}`}
      aria-labelledby="bag-title"
      onClose={() => {
        if (isOpen) closeCart();
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) closeCart();
      }}
    >
      <div className="cart-sheet">
        <header className="cart-head">
          <h2 id="bag-title">
            Your bag{" "}
            <span>({lines.reduce((total, line) => total + line.qty, 0)})</span>
          </h2>
          <button
            type="button"
            className="icon-button"
            onClick={closeCart}
            aria-label="Close bag"
            autoFocus
          >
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
                  ? `You're ${formatPrice(remaining)} from complimentary shipping`
                  : "Complimentary shipping applied"}
              </p>
              <div className="meter-track">
                <span style={{ width: `${progress}%` }} />
              </div>
            </div>

            <ul className="cart-lines">
              {lines.map((line) => {
                const product = getProduct(line.slug);
                if (!product) return null;
                return (
                  <li key={`${line.slug}-${line.size}`} className="cart-line">
                    <Link href={`/product/${product.slug}`} className="cart-line-image" onClick={closeCart}>
                      <Image
                        src={product.image}
                        alt={product.alt}
                        width={140}
                        height={175}
                        sizes="140px"
                      />
                    </Link>
                    <div className="cart-line-body">
                      <div className="cart-line-top">
                        <div>
                          <Link href={`/product/${product.slug}`} onClick={closeCart}>
                            {product.name}
                          </Link>
                          <p className="cart-line-meta">
                            {product.color} · Size {line.size}
                          </p>
                        </div>
                        <p className="cart-line-price">{formatPrice(product.price * line.qty)}</p>
                      </div>
                      <div className="cart-line-bottom">
                        <div className="qty" aria-label={`Quantity for ${product.name}`}>
                          <button
                            type="button"
                            onClick={() => setQty(line.slug, line.size, line.qty - 1)}
                            aria-label="Decrease quantity"
                          >
                            <MinusIcon className="icon-xs" />
                          </button>
                          <span aria-live="polite">{line.qty}</span>
                          <button
                            type="button"
                            onClick={() => setQty(line.slug, line.size, line.qty + 1)}
                            aria-label="Increase quantity"
                          >
                            <PlusIcon className="icon-xs" />
                          </button>
                        </div>
                        <button
                          type="button"
                          className="link-quiet"
                          onClick={() => remove(line.slug, line.size)}
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>

            <div className="cart-foot">
              <div className="cart-subtotal">
                <span>Subtotal</span>
                <span>{formatPrice(subtotal)}</span>
              </div>
              <p className="cart-tax">Taxes calculated at checkout. Shipping is free over $200.</p>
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
      </div>
    </dialog>
  );
}
