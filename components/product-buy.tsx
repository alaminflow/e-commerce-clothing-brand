"use client";

import { useState } from "react";
import { useCart } from "@/lib/cart";
import type { Product } from "@/lib/products";
import { ArrowIcon, MinusIcon, PlusIcon } from "@/components/icons";

export function ProductBuy({ product }: { product: Product }) {
  const { add } = useCart();
  const oneSize = product.sizes.length === 1;
  const [size, setSize] = useState<string | null>(oneSize ? product.sizes[0] : null);
  const [qty, setQty] = useState(1);
  const [message, setMessage] = useState<string | null>(null);

  function handleAdd() {
    if (!size) {
      setMessage("Choose a size first.");
      return;
    }
    setMessage(null);
    add(product.slug, size, qty);
    setQty(1);
  }

  return (
    <>
      <div className="option-block">
        <div className="option-label">
          <span>Size</span>
          <span>
            {size ? `Size ${size}` : "Select a size"} · <a href="mailto:care@rime.studio">Size guide</a>
          </span>
        </div>
        <div className="size-list" role="group" aria-label="Choose a size">
          {product.sizes.map((option) => (
            <button
              key={option}
              type="button"
              className="size-button"
              aria-pressed={size === option}
              onClick={() => {
                setSize(option);
                setMessage(null);
              }}
            >
              {option}
            </button>
          ))}
        </div>
      </div>

      <div className="add-row">
        <div className="qty" aria-label="Quantity">
          <button type="button" onClick={() => setQty((value) => Math.max(1, value - 1))} aria-label="Decrease quantity">
            <MinusIcon className="icon-xs" />
          </button>
          <span aria-live="polite">{qty}</span>
          <button type="button" onClick={() => setQty((value) => Math.min(20, value + 1))} aria-label="Increase quantity">
            <PlusIcon className="icon-xs" />
          </button>
        </div>
        <button type="button" className="button button-solid" onClick={handleAdd}>
          Add to bag — ${(product.price * qty) / 100}
          <ArrowIcon className="icon-sm" />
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
