/** The two roles the app knows about. Customers may buy; admins may operate. */
export type Role = "customer" | "admin";

export type Category =
  | "Outerwear"
  | "Knitwear"
  | "Shirts"
  | "Trousers"
  | "Footwear"
  | "Accessories";

export const CATEGORIES: Category[] = [
  "Outerwear",
  "Knitwear",
  "Shirts",
  "Trousers",
  "Footwear",
  "Accessories",
];

/**
 * The order lifecycle. Approving is a fulfilment step that happens only after
 * payment; cancelling and refunding are terminal.
 */
export type OrderStatus =
  | "pending_payment"
  | "paid"
  | "approved"
  | "fulfilled"
  | "cancelled"
  | "refunded";

export const ORDER_STATUSES: OrderStatus[] = [
  "pending_payment",
  "paid",
  "approved",
  "fulfilled",
  "cancelled",
  "refunded",
];

/** Statuses that count toward revenue. Pending and cancelled do not. */
export const REVENUE_STATUSES: OrderStatus[] = ["paid", "approved", "fulfilled"];

export const STATUS_LABELS: Record<OrderStatus, string> = {
  pending_payment: "Awaiting payment",
  paid: "Paid",
  approved: "Approved",
  fulfilled: "Fulfilled",
  cancelled: "Cancelled",
  refunded: "Refunded",
};

/**
 * The only legal transitions. Anything else is rejected with 409 so a late
 * webhook or a double click cannot move an order backwards.
 */
export const ALLOWED_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending_payment: ["paid", "cancelled"],
  paid: ["approved", "cancelled", "refunded"],
  approved: ["fulfilled", "cancelled", "refunded"],
  fulfilled: ["refunded"],
  cancelled: [],
  refunded: [],
};

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return ALLOWED_TRANSITIONS[from]?.includes(to) ?? false;
}

/** Public product shape returned by the API and rendered by the storefront. */
export type ProductVariantView = {
  id: string;
  size: string;
  sku: string;
  stock: number;
  inStock: boolean;
  lowStock: boolean;
};

export type ProductView = {
  id: string;
  slug: string;
  name: string;
  summary: string;
  description: string;
  category: Category;
  color: string;
  image: string;
  alt: string;
  priceCents: number;
  salePriceCents: number | null;
  saleEndsAt: string | null;
  effectivePriceCents: number;
  onSale: boolean;
  featured: boolean;
  badge?: string;
  variants: ProductVariantView[];
  rating: { average: number; count: number };
};

export type ReviewView = {
  id: string;
  productId: string;
  rating: number;
  body: string;
  author: string;
  createdAt: string;
};

export type CartLineView = {
  variantId: string;
  productId: string;
  slug: string;
  name: string;
  size: string;
  quantity: number;
  unitPriceCents: number;
  lineTotalCents: number;
};

export type OrderView = {
  id: string;
  orderNumber: string;
  email: string;
  customerName: string | null;
  status: OrderStatus;
  subtotalCents: number;
  shippingCents: number;
  discountCents: number;
  pointsDiscountCents: number;
  totalCents: number;
  refundedCents: number;
  createdAt: string;
  paidAt: string | null;
  approvedAt: string | null;
  fulfilledAt: string | null;
  cancelledAt: string | null;
  refundedAt: string | null;
  items: Array<{
    id: string;
    productName: string;
    size: string;
    quantity: number;
    unitPriceCents: number;
    lineTotalCents: number;
  }>;
};

export type DashboardSummary = {
  revenueTodayCents: number;
  revenueMonthCents: number;
  revenueYearCents: number;
  revenueAllTimeCents: number;
  ordersToday: number;
  ordersMonth: number;
  ordersYear: number;
  averageOrderCents: number;
  unitsSoldMonth: number;
  lowStock: Array<{ productName: string; size: string; stock: number }>;
  outOfStock: Array<{ productName: string; size: string; stock: number }>;
  recentOrders: Array<{
    id: string;
    orderNumber: string;
    email: string;
    totalCents: number;
    status: OrderStatus;
    createdAt: string;
  }>;
  topProducts: Array<{ name: string; unitsSold: number; revenueCents: number }>;
};
