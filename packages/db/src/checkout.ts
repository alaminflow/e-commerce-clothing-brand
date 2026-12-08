import type { DatabaseHandle } from "./client";
import {
  isCartError,
  isDiscountError,
  isPointsError,
  isStockError,
} from "./client";

export type CheckoutLine = { variantId: string; quantity: number };

export type CheckoutRequest = {
  orderNumber: string;
  lines: CheckoutLine[];
  email: string;
  customerName?: string | null;
  userId?: string | null;
  stripeSessionId?: string | null;
  discountCode?: string | null;
  redeemPoints?: number;
  reservationMinutes?: number;
};

export type CheckoutResult = {
  orderId: string;
  orderNumber: string;
  subtotalCents: number;
  shippingCents: number;
  discountCents: number;
  pointsDiscountCents: number;
  totalCents: number;
};

export class CheckoutError extends Error {
  constructor(
    message: string,
    readonly reason: "stock" | "discount" | "points" | "cart" | "unknown",
  ) {
    super(message);
    this.name = "CheckoutError";
  }
}

/**
 * Calls the atomic checkout function. Everything happens in one round trip, so
 * either the whole cart is reserved and the order is created, or nothing is.
 */
export async function checkout(
  handle: DatabaseHandle,
  request: CheckoutRequest,
): Promise<CheckoutResult> {
  const payload = JSON.stringify({
    orderNumber: request.orderNumber,
    lines: request.lines,
    email: request.email,
    customerName: request.customerName ?? null,
    userId: request.userId ?? null,
    stripeSessionId: request.stripeSessionId ?? null,
    discountCode: request.discountCode ?? null,
    redeemPoints: request.redeemPoints ?? 0,
    reservationMinutes: request.reservationMinutes ?? 30,
  });

  try {
    const rows = await handle.execute("select rime_checkout($1::jsonb) as result", [payload]);
    const value = rows[0]?.result;
    const parsed = typeof value === "string" ? JSON.parse(value) : value;
    return parsed as CheckoutResult;
  } catch (error) {
    if (isStockError(error)) {
      throw new CheckoutError(stockMessage(error), "stock");
    }
    if (isDiscountError(error)) {
      throw new CheckoutError(discountMessage(error), "discount");
    }
    if (isPointsError(error)) {
      throw new CheckoutError("You do not have enough points for that redemption.", "points");
    }
    if (isCartError(error)) {
      throw new CheckoutError("The cart contains an item that is no longer valid.", "cart");
    }
    throw error;
  }
}

function stockMessage(error: unknown): string {
  const text = error instanceof Error ? error.message : String(error);
  const match = /insufficient stock for variant ([0-9a-f-]{36})/i.exec(text);
  if (!match) return "One of the items in your bag just sold out.";
  return `One of the items in your bag just sold out (variant ${match[1]}).`;
}

function discountMessage(error: unknown): string {
  const text = error instanceof Error ? error.message : String(error);
  if (text.includes("expired")) return "That discount code has expired.";
  if (text.includes("inactive")) return "That discount code is no longer available.";
  if (text.includes("minimum")) return "Your order does not meet the minimum for that code.";
  if (text.includes("fully redeemed")) return "That discount code has been used up.";
  return "That discount code could not be applied.";
}

/** Releases stock held by an unpaid order. Idempotent. */
export async function releaseOrder(handle: DatabaseHandle, orderId: string): Promise<boolean> {
  const rows = await handle.execute("select rime_release_order($1::uuid) as released", [orderId]);
  return Boolean(rows[0]?.released);
}
