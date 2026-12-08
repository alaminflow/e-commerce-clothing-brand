"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, formatCents, formatDate } from "@/lib/client-api";

type Order = {
  id: string;
  orderNumber: string;
  status: string;
  totalCents: number;
  createdAt: string;
};

/** A customer's own order history. Guest orders never appear here. */
export default function AccountOrdersPage() {
  const [orders, setOrders] = useState<Order[] | null>(null);

  useEffect(() => {
    api<{ orders: Order[] }>("account/orders").then((result) => {
      if (result.ok) setOrders(result.data.orders);
    });
  }, []);

  if (!orders) return <p className="admin-muted">Loading…</p>;

  return (
    <div className="admin-section">
      <header className="admin-head">
        <div>
          <p className="eyebrow">History</p>
          <h1>Your orders</h1>
        </div>
      </header>

      {orders.length === 0 ? (
        <div className="empty-state">
          <p>You have not placed an order yet.</p>
          <Link href="/shop" className="button" style={{ marginTop: 20 }}>
            Shop the collection
          </Link>
        </div>
      ) : (
        <table className="admin-table">
          <thead>
            <tr>
              <th>Order</th>
              <th>Date</th>
              <th>Total</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((order) => (
              <tr key={order.id}>
                <td>{order.orderNumber}</td>
                <td>{formatDate(order.createdAt)}</td>
                <td>{formatCents(order.totalCents)}</td>
                <td>
                  <span className={`status status-${order.status}`}>
                    {order.status.replace(/_/g, " ")}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
