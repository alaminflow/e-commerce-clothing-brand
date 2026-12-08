import { describe, expect, it } from "vitest";
import {
  effectivePrice,
  fixedDiscount,
  formatPrice,
  isOnSale,
  orderTotal,
  percentDiscount,
  pointsForOrder,
  pointsToCents,
  shippingFor,
  FREE_SHIPPING_THRESHOLD_CENTS,
  STANDARD_SHIPPING_CENTS,
} from "./money";

describe("shipping", () => {
  it("charges nothing exactly at the threshold", () => {
    expect(shippingFor(FREE_SHIPPING_THRESHOLD_CENTS)).toBe(0);
  });

  it("charges the flat fee one cent below the threshold", () => {
    expect(shippingFor(FREE_SHIPPING_THRESHOLD_CENTS - 1)).toBe(STANDARD_SHIPPING_CENTS);
  });

  it("charges the flat fee on an empty bag", () => {
    expect(shippingFor(0)).toBe(STANDARD_SHIPPING_CENTS);
  });
});

describe("discounts", () => {
  it("rounds a percentage discount down", () => {
    // 10% of 1999 is 199.9; the customer keeps the extra cent.
    expect(percentDiscount(1999, 10)).toBe(199);
  });

  it("never discounts more than the subtotal", () => {
    expect(percentDiscount(500, 100)).toBe(500);
    expect(fixedDiscount(500, 10_000)).toBe(500);
  });

  it("ignores zero and negative inputs", () => {
    expect(percentDiscount(0, 10)).toBe(0);
    expect(percentDiscount(1000, 0)).toBe(0);
    expect(fixedDiscount(1000, -50)).toBe(0);
  });

  it("treats a percentage above 100 as 100", () => {
    expect(percentDiscount(1000, 250)).toBe(1000);
  });
});

describe("total", () => {
  it("adds shipping and subtracts both discounts", () => {
    expect(
      orderTotal({ subtotalCents: 10_000, discountCents: 1_000, pointsDiscountCents: 500 }),
    ).toBe(10_000 + STANDARD_SHIPPING_CENTS - 1_500);
  });

  it("never goes below zero", () => {
    expect(
      orderTotal({ subtotalCents: 1_000, discountCents: 5_000, pointsDiscountCents: 5_000 }),
    ).toBe(0);
  });
});

describe("points", () => {
  it("earns one point per whole dollar", () => {
    expect(pointsForOrder(10_099)).toBe(100);
    expect(pointsForOrder(99)).toBe(0);
  });

  it("converts points to cents one for one", () => {
    expect(pointsToCents(500)).toBe(500);
    expect(pointsToCents(-5)).toBe(0);
  });
});

describe("sales", () => {
  const now = new Date("2026-12-01T12:00:00Z");

  it("is on sale when a lower price is set and no end date", () => {
    expect(isOnSale(20_000, 15_000, null, now)).toBe(true);
    expect(effectivePrice(20_000, 15_000, null, now)).toBe(15_000);
  });

  it("is not on sale once the end date has passed", () => {
    expect(isOnSale(20_000, 15_000, "2026-11-30T00:00:00Z", now)).toBe(false);
    expect(effectivePrice(20_000, 15_000, "2026-11-30T00:00:00Z", now)).toBe(20_000);
  });

  it("ignores a sale price that is not lower than the list price", () => {
    expect(isOnSale(20_000, 20_000, null, now)).toBe(false);
    expect(isOnSale(20_000, 0, null, now)).toBe(false);
  });
});

describe("formatting", () => {
  it("hides cents on whole dollar amounts", () => {
    expect(formatPrice(52_000)).toBe("$520");
  });

  it("shows cents when they exist", () => {
    expect(formatPrice(19_999)).toBe("$199.99");
  });
});
