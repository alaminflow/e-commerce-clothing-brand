"use client";

import { useCallback, useEffect, useState } from "react";
import { api, formatCents, formatDate } from "@/lib/client-api";

/**
 * Order management. Approving is a fulfilment step after payment; cancelling a
 * pending order releases its stock; cancelling an approved order before it
 * ships does not double-restock. The API enforces every transition, so the
 * buttons here are just shortcuts to legal moves.
 */

type AdminOrder = {
  id: string;
  orderNumber: string;
  email: string;
  customerName: string | null;
  status: string;
  totalCents: number;
  itemCount?: number;
  createdAt: string;
};

type OrderDetail = {
  order: AdminOrder & {
    subtotalCents: number;
    shippingCents: number;
    discountCents: number;
    pointsDiscountCents: number;
  };
  items: Array<{
    id: string;
    productName: string;
    size: string;
    quantity: number;
    unitPriceCents: number;
    lineTotalCents: number;
  }>;
  discount: { code: string; amountCents: number } | null;
};

const FILTERS = ["all", "pending_payment", "paid", "approved", "fulfilled", "cancelled", "refunded"];

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [filter, setFilter] = useState("all");
  const [detail, setDetail] = useState<OrderDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    const query = filter === "all" ? "" : `?status=${encodeURIComponent(filter)}`;
    const result = await api<{ orders: AdminOrder[] }>(`admin/orders${query}`);
    if (result.ok) setOrders(result.data.orders);
    else setError(result.error);
  }, [filter]);

  useEffect(() => {
    void load();
  }, [load]);

  async function open(id: string) {
    const result = await api<OrderDetail>(`admin/orders/${id}`);
    if (result.ok) setDetail(result.data);
    else setError(result.error);
  }

  async function act(id: string, action: "approve" | "cancel" | "fulfil" | "restock") {
    const result = await api<{ ok: boolean }>(`admin/orders/${id}/${action}`, { method: "POST" });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setMessage(`Order ${action}d.`);
    await load();
    if (detail?.order.id === id) {
      const refreshed = await api<OrderDetail>(`admin/orders/${id}`);
      if (refreshed.ok) setDetail(refreshed.data);
    }
  }

  return (
    <div className="admin-section">
      <header className="admin-head">
        <div>
          <p className="eyebrow">Fulfilment</p>
          <h1>Orders</h1>
        </div>
      </header>

      <div className="filter-group admin-filters" aria-label="Filter orders">
        {FILTERS.map((value) => (
          <button
            key={value}
            type="button"
            className={`filter-link${filter === value ? " is-active" : ""}`}
            onClick={() => setFilter(value)}
          >
            {value.replace(/_/g, " ")}
          </button>
        ))}
      </div>

      {message && <p className="admin-ok">{message}</p>}
      {error && <p className="form-error">{error}</p>}

      <table className="admin-table">
        <thead>
          <tr>
            <th>Order</th>
            <th>Customer</th>
            <th>Items</th>
            <th>Total</th>
            <th>Status</th>
            <th>Placed</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {orders.map((order) => (
            <tr key={order.id}>
              <td>{order.orderNumber}</td>
              <td>
                {order.customerName ?? "Guest"}
                <span className="admin-sub">{order.email}</span>
              </td>
              <td>{order.itemCount ?? "—"}</td>
              <td>{formatCents(order.totalCents)}</td>
              <td>
                <span className={`status status-${order.status}`}>
                  {order.status.replace(/_/g, " ")}
                </span>
              </td>
              <td>{formatDate(order.createdAt)}</td>
              <td className="admin-actions">
                <button type="button" className="link-quiet" onClick={() => open(order.id)}>
                  Open
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {detail && (
        <section className="admin-modal" role="dialog" aria-modal="true">
          <div className="admin-modal-body">
            <div className="admin-card-head">
              <h2>Order {detail.order.orderNumber}</h2>
              <button type="button" className="link-quiet" onClick={() => setDetail(null)}>
                Close
              </button>
            </div>

            <p className="admin-muted">
              {detail.order.customerName ?? "Guest"} · {detail.order.email}
            </p>

            <table className="admin-table">
              <thead>
                <tr>
                  <th>Piece</th>
                  <th>Size</th>
                  <th>Qty</th>
                  <th>Line</th>
                </tr>
              </thead>
              <tbody>
                {detail.items.map((item) => (
                  <tr key={item.id}>
                    <td>{item.productName}</td>
                    <td>{item.size}</td>
                    <td>{item.quantity}</td>
                    <td>{formatCents(item.lineTotalCents)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <dl className="admin-totals">
              <div>
                <dt>Subtotal</dt>
                <dd>{formatCents(detail.order.subtotalCents)}</dd>
              </div>
              <div>
                <dt>Shipping</dt>
                <dd>{formatCents(detail.order.shippingCents)}</dd>
              </div>
              {detail.discount && (
                <div>
                  <dt>Discount ({detail.discount.code})</dt>
                  <dd>−{formatCents(detail.discount.amountCents)}</dd>
                </div>
              )}
              {detail.order.pointsDiscountCents > 0 && (
                <div>
                  <dt>Points</dt>
                  <dd>−{formatCents(detail.order.pointsDiscountCents)}</dd>
                </div>
              )}
              <div className="admin-total-row">
                <dt>Total</dt>
                <dd>{formatCents(detail.order.totalCents)}</dd>
              </div>
            </dl>

            <div className="admin-actions admin-actions-wide">
              {detail.order.status === "paid" && (
                <button type="button" className="button button-solid" onClick={() => act(detail.order.id, "approve")}>
                  Approve for fulfilment
                </button>
              )}
              {detail.order.status === "approved" && (
                <button type="button" className="button button-solid" onClick={() => act(detail.order.id, "fulfil")}>
                  Mark fulfilled and email customer
                </button>
              )}
              {(detail.order.status === "pending_payment" || detail.order.status === "paid") && (
                <button type="button" className="button" onClick={() => act(detail.order.id, "cancel")}>
                  Cancel and restock
                </button>
              )}
              {(detail.order.status === "fulfilled" || detail.order.status === "refunded") && (
                <button type="button" className="button" onClick={() => act(detail.order.id, "restock")}>
                  Restock returned goods
                </button>
              )}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
