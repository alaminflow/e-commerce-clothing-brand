/**
 * Money is always an integer number of cents. Nothing in this codebase stores
 * or computes a price as a float, so a total can never drift by a cent.
 */

export const CURRENCY = "USD" as const;

/** Orders at or above this subtotal ship for free. */
export const FREE_SHIPPING_THRESHOLD_CENTS = 20_000;

/** Flat shipping charge when the subtotal is below the free threshold. */
export const STANDARD_SHIPPING_CENTS = 1_500;

/** A variant at or below this many units is shown as low stock. */
export const LOW_STOCK_THRESHOLD = 3;

/** Points are worth this many cents each when redeemed. */
export const POINTS_TO_CENTS = 1;

/** The smallest number of points a customer may redeem in one order. */
export const MIN_POINTS_REDEMPTION = 500;

/** Points earned per whole dollar of a paid order's subtotal. */
export const POINTS_PER_DOLLAR = 1;

export function shippingFor(subtotalCents: number): number {
  return subtotalCents >= FREE_SHIPPING_THRESHOLD_CENTS ? 0 : STANDARD_SHIPPING_CENTS;
}

/**
 * Percentage discounts round down so the shop never charges less than the
 * stated rate implies. The result can never exceed the subtotal.
 */
export function percentDiscount(subtotalCents: number, percent: number): number {
  if (subtotalCents <= 0 || percent <= 0) return 0;
  const capped = Math.min(percent, 100);
  const discount = Math.floor((subtotalCents * capped) / 100);
  return Math.min(discount, subtotalCents);
}

/** A fixed discount can never take a total below zero. */
export function fixedDiscount(subtotalCents: number, cents: number): number {
  if (subtotalCents <= 0 || cents <= 0) return 0;
  return Math.min(cents, subtotalCents);
}

/** Points convert to cents at a fixed rate and are always whole points. */
export function pointsToCents(points: number): number {
  if (points <= 0) return 0;
  return Math.trunc(points) * POINTS_TO_CENTS;
}

/** The points a paid order earns, based on its pre-discount subtotal. */
export function pointsForOrder(subtotalCents: number): number {
  if (subtotalCents <= 0) return 0;
  return Math.floor(subtotalCents / 100) * POINTS_PER_DOLLAR;
}

/**
 * total = subtotal + shipping - discount - points, clamped at zero so a stack
 * of discounts can never produce a negative charge.
 */
export function orderTotal({
  subtotalCents,
  discountCents = 0,
  pointsDiscountCents = 0,
}: {
  subtotalCents: number;
  discountCents?: number;
  pointsDiscountCents?: number;
}): number {
  const shipping = shippingFor(subtotalCents);
  const total = subtotalCents + shipping - discountCents - pointsDiscountCents;
  return Math.max(0, total);
}

export function formatPrice(cents: number, options: { showCents?: boolean } = {}): string {
  const showCents = options.showCents ?? cents % 100 !== 0;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: CURRENCY,
    minimumFractionDigits: showCents ? 2 : 0,
    maximumFractionDigits: showCents ? 2 : 0,
  }).format(cents / 100);
}

/** True when a product should show a sale badge right now. */
export function isOnSale(
  priceCents: number,
  salePriceCents: number | null | undefined,
  saleEndsAt: Date | string | null | undefined,
  now: Date = new Date(),
): boolean {
  if (typeof salePriceCents !== "number" || salePriceCents <= 0) return false;
  if (salePriceCents >= priceCents) return false;
  if (!saleEndsAt) return true;
  const ends = saleEndsAt instanceof Date ? saleEndsAt : new Date(saleEndsAt);
  return Number.isFinite(ends.getTime()) && ends.getTime() > now.getTime();
}

/** The price a customer actually pays for one unit right now. */
export function effectivePrice(
  priceCents: number,
  salePriceCents: number | null | undefined,
  saleEndsAt: Date | string | null | undefined,
  now: Date = new Date(),
): number {
  return isOnSale(priceCents, salePriceCents, saleEndsAt, now)
    ? (salePriceCents as number)
    : priceCents;
}
