import type { ProductView } from "@rime/shared";
import { formatPrice } from "@rime/shared";

export type Product = ProductView;

/**
 * The cart is client-side. It stores only variant ids and quantities, never
 * prices, so a stale tab cannot lock in an old price. The server recomputes
 * everything at checkout.
 */
export type CartLine = {
  variantId: string;
  productId: string;
  slug: string;
  name: string;
  size: string;
  image: string;
  color: string;
  unitPriceCents: number;
  quantity: number;
};

export const categories = [
  "Outerwear",
  "Knitwear",
  "Shirts",
  "Trousers",
  "Footwear",
  "Accessories",
] as const;

export type Category = (typeof categories)[number];

export function lineTotal(line: CartLine): number {
  return line.unitPriceCents * line.quantity;
}

export function cartSubtotal(lines: CartLine[]): number {
  return lines.reduce((sum, line) => sum + lineTotal(line), 0);
}

export function lineFromProduct(
  product: ProductView,
  size: string,
  quantity: number,
): CartLine | null {
  const variant = product.variants.find((candidate) => candidate.size === size);
  if (!variant) return null;
  return {
    variantId: variant.id,
    productId: product.id,
    slug: product.slug,
    name: product.name,
    size: variant.size,
    image: product.image,
    color: product.color,
    unitPriceCents: product.effectivePriceCents,
    quantity,
  };
}

/** A product card needs a compact display price, including any sale. */
export function cardPrice(product: ProductView): string {
  return formatPrice(product.effectivePriceCents);
}

export function cardWasPrice(product: ProductView): string | null {
  return product.onSale ? formatPrice(product.priceCents) : null;
}

export function stockLabel(product: ProductView): {
  tone: "in" | "low" | "out";
  text: string;
} {
  const inStock = product.variants.filter((variant) => variant.inStock);
  if (inStock.length === 0) return { tone: "out", text: "Sold out" };
  const total = inStock.reduce((sum, variant) => sum + variant.stock, 0);
  if (inStock.some((variant) => variant.lowStock)) {
    return { tone: "low", text: `Low stock — ${total} left` };
  }
  return { tone: "in", text: "In stock" };
}
