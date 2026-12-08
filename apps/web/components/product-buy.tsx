"use client";

import { useState } from "react";
import { useCart } from "@/lib/cart";
import { lineFromProduct } from "@/lib/products";
import { formatPrice } from "@rime/shared";
import type { ProductView } from "@rime/shared";
import { ArrowIcon, MinusIcon, PlusIcon } from "@/components/icons";

/**
 * Size and quantity, then add to bag.
 *
 * Only sizes with stock are selectable, and the quantity is capped at what that
 * size actually has, so the customer cannot build a basket that checkout will
 * reject. The server still re-checks.
 */
export function ProductBuy({ product }: { product: ProductView }) {
  const { add } = useCart();
  const firstAvailable = product.variants.find((variant) => variant.inStock);
  const [size, setSize] = useState<string | null>(
    product.variants.length === 1 ? product.variants[0].size : (firstAvailable?.size ?? null),
  );
  const [qty, setQty] = useState(1);
  const [message, setMessage] = useState<string | null>(null);

  const variant = product.variants.find((candidate) => candidate.size === size);
  const maxQty = variant?.stock ?? 1;
  const soldOut = product.variants.every((candidate) => !candidate.inStock);

  function handleAdd() {
    if (!size) {
      setMessage("Choose a size first.");
      return;
    }
    if (!variant?.inStock) {
      setMessage("That size is sold out.");
      return;
    }
    const line = lineFromProduct(product, size, qty);
    if (!line) return;
    add(line);
    setMessage(null);
    setQty(1);
  }

  return (
    <>
      <div className="option-block">
        <div className="option-label">
          <span>Size</span>
          <span>
            {size ? `Size ${size}` : "Select a size"} ·{" "}
            <a href="/size-guide">Size guide</a>
          </span>
        </div>
        <div className="size-list" role="group" aria-label="Choose a size">
          {product.variants.map((option) => (
            <button
              key={option.id}
              type="button"
              className="size-button"
              aria-pressed={size === option.size}
              disabled={!option.inStock}
              onClick={() => {
                setSize(option.size);
                setQty(1);
                setMessage(null);
              }}
            >
              {option.size}
              {!option.inStock && <span className="visually-hidden"> (sold out)</span>}
            </button>
          ))}
        </div>
        {variant && variant.inStock && variant.lowStock && (
          <p className="pdp-stock-note">Only {variant.stock} left in this size.</p>
        )}
        {variant && !variant.inStock && <p className="pdp-stock-note">This size is sold out.</p>}
      </div>

      <div className="add-row">
        <div className="qty" aria-label="Quantity">
          <button
            type="button"
            onClick={() => setQty((value) => Math.max(1, value - 1))}
            aria-label="Decrease quantity"
            disabled={soldOut}
          >
            <MinusIcon className="icon-xs" />
          </button>
          <span aria-live="polite">{qty}</span>
          <button
            type="button"
            onClick={() => setQty((value) => Math.min(maxQty, value + 1))}
            aria-label="Increase quantity"
            disabled={soldOut || qty >= maxQty}
          >
            <PlusIcon className="icon-xs" />
          </button>
        </div>
        <button
          type="button"
          className="button button-solid"
          onClick={handleAdd}
          disabled={soldOut}
        >
          {soldOut ? "Sold out" : `Add to bag — ${formatPrice(product.effectivePriceCents * qty)}`}
          {!soldOut && <ArrowIcon className="icon-sm" />}
        </button>
      </div>

      {message && (
        <p className="form-error" role="alert">
          {message}
        </p>
      )}

      <ul className="pdp-notes">
        <li>Free shipping over $200</li>
        <li>30-day returns</li>
        <li>Repairs for life</li>
      </ul>
    </>
  );
}
