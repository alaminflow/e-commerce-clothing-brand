"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { formatPrice } from "@rime/shared";
import type { ProductView } from "@rime/shared";
import { useCart } from "@/lib/cart";
import { lineFromProduct } from "@/lib/products";
import { ArrowIcon } from "@/components/icons";
import { WishlistButton } from "@/components/wishlist-button";

/**
 * Product card.
 *
 * The price sits on the image itself, and a quick add appears on hover or
 * keyboard focus. On touch screens, where hover does not exist, the add button
 * is always visible so the card is still usable.
 *
 * Quick add needs a size. A one-size product can be added in a single click; a
 * sized product opens a small picker rather than guessing.
 */
export function ProductCard({
  product,
  priority = false,
}: {
  product: ProductView;
  priority?: boolean;
}) {
  const { add } = useCart();
  const [picking, setPicking] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const oneSize = product.variants.length === 1 && product.variants[0].size === "One size";
  const soldOut = product.variants.every((variant) => !variant.inStock);
  const lowStock = !soldOut && product.variants.some((variant) => variant.lowStock);

  function addSize(size: string) {
    const line = lineFromProduct(product, size, 1);
    if (!line) {
      setMessage("That size is no longer available.");
      return;
    }
    add(line);
    setPicking(false);
    setMessage(null);
  }

  return (
    <article className="product-card">
      <div className="product-media-wrap">
        <Link href={`/product/${product.slug}`} className="product-media" aria-label={product.name}>
          <Image
            src={product.image}
            alt={product.alt}
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
            priority={priority}
          />

          {/* Price on the image, as requested: readable over any photo. */}
          <span className="product-price-tag">
            {product.onSale ? (
              <>
                <span className="product-price-now">{formatPrice(product.effectivePriceCents)}</span>
                <s className="product-price-was">{formatPrice(product.priceCents)}</s>
              </>
            ) : (
              formatPrice(product.priceCents)
            )}
          </span>

          {(product.onSale || product.featured) && (
            <span className="product-badge">{product.onSale ? "Sale" : "New"}</span>
          )}

          {soldOut && <span className="product-soldout">Sold out</span>}

          <WishlistButton productId={product.id} name={product.name} />
        </Link>

        {!soldOut && (
          <div className="product-quickadd">
            {picking ? (
              <div className="quickadd-sizes" role="group" aria-label={`Choose a size for ${product.name}`}>
                {product.variants.map((variant) => (
                  <button
                    key={variant.id}
                    type="button"
                    disabled={!variant.inStock}
                    onClick={() => addSize(variant.size)}
                    aria-label={`Add ${product.name} size ${variant.size} to bag`}
                  >
                    {variant.size}
                  </button>
                ))}
                <button
                  type="button"
                  className="quickadd-cancel"
                  onClick={() => setPicking(false)}
                  aria-label="Cancel"
                >
                  ×
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="quickadd-button"
                onClick={() => {
                  if (oneSize) addSize(product.variants[0].size);
                  else setPicking(true);
                }}
              >
                {oneSize ? "Add to bag" : "Quick add"}
                <ArrowIcon className="icon-xs" />
              </button>
            )}
          </div>
        )}
      </div>

      <div className="product-info">
        <div className="product-row">
          <h3>
            <Link href={`/product/${product.slug}`}>{product.name}</Link>
          </h3>
          <p className="product-price-fallback">{formatPrice(product.effectivePriceCents)}</p>
        </div>
        <p className="product-meta">
          {product.color}
          {lowStock && <span className="product-low"> · Low stock</span>}
        </p>
        {product.rating.count > 0 && (
          <p className="product-rating" aria-label={`Rated ${product.rating.average} out of 5`}>
            {"★".repeat(Math.round(product.rating.average))}
            <span>{product.rating.average.toFixed(1)} ({product.rating.count})</span>
          </p>
        )}
        {message && (
          <p className="form-error" role="alert">
            {message}
          </p>
        )}
      </div>
    </article>
  );
}
