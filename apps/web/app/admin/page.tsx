"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { DashboardSummary } from "@rime/shared";
import { api, formatCents, formatDate } from "@/lib/client-api";

/**
 * The dashboard the owner reads every morning: today's revenue, the month and
 * the year, what sold, and what is running out.
 */
export default function AdminDashboardPage() {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<DashboardSummary>("admin/dashboard").then((result) => {
      if (result.ok) setSummary(result.data);
      else setError(result.error);
    });
  }, []);

  if (error) {
    return (
      <div className="admin-section">
        <p className="form-error">{error}</p>
      </div>
    );
  }

  if (!summary) {
    return (
      <div className="admin-section">
        <p className="admin-muted">Loading figures…</p>
      </div>
    );
  }

  return (
    <div className="admin-section">
      <header className="admin-head">
        <div>
          <p className="eyebrow">Overview</p>
          <h1>Dashboard</h1>
        </div>
        <p className="admin-muted">All figures in USD, days counted in Oslo time.</p>
      </header>

      <div className="stat-grid">
        <Stat label="Revenue today" value={formatCents(summary.revenueTodayCents)} />
        <Stat label="This month" value={formatCents(summary.revenueMonthCents)} />
        <Stat label="This year" value={formatCents(summary.revenueYearCents)} />
        <Stat label="All time" value={formatCents(summary.revenueAllTimeCents)} />
        <Stat label="Orders today" value={String(summary.ordersToday)} />
        <Stat label="Orders this month" value={String(summary.ordersMonth)} />
        <Stat label="Units sold this month" value={String(summary.unitsSoldMonth)} />
        <Stat label="Average order" value={formatCents(summary.averageOrderCents)} />
      </div>

      <div className="admin-columns">
        <section className="admin-card">
          <h2>Low stock</h2>
          {summary.lowStock.length === 0 ? (
            <p className="admin-muted">Nothing is running low.</p>
          ) : (
            <ul className="admin-list">
              {summary.lowStock.map((item) => (
                <li key={`${item.productName}-${item.size}`}>
                  <span>
                    {item.productName} · {item.size}
                  </span>
                  <strong className="is-warn">{item.stock} left</strong>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="admin-card">
          <h2>Sold out</h2>
          {summary.outOfStock.length === 0 ? (
            <p className="admin-muted">Nothing is sold out.</p>
          ) : (
            <ul className="admin-list">
              {summary.outOfStock.map((item) => (
                <li key={`${item.productName}-${item.size}`}>
                  <span>
                    {item.productName} · {item.size}
                  </span>
                  <strong className="is-bad">Out</strong>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="admin-card">
          <h2>Top pieces this year</h2>
          {summary.topProducts.length === 0 ? (
            <p className="admin-muted">No sales yet.</p>
          ) : (
            <ul className="admin-list">
              {summary.topProducts.map((item) => (
                <li key={item.name}>
                  <span>{item.name}</span>
                  <strong>
                    {item.unitsSold} · {formatCents(item.revenueCents)}
                  </strong>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="admin-card admin-card-wide">
          <div className="admin-card-head">
            <h2>Recent orders</h2>
            <Link href="/admin/orders" className="link-quiet">
              All orders
            </Link>
          </div>
          {summary.recentOrders.length === 0 ? (
            <p className="admin-muted">No orders yet.</p>
          ) : (
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Customer</th>
                  <th>Total</th>
                  <th>Status</th>
                  <th>Placed</th>
                </tr>
              </thead>
              <tbody>
                {summary.recentOrders.map((order) => (
                  <tr key={order.id}>
                    <td>
                      <Link href="/admin/orders">{order.orderNumber}</Link>
                    </td>
                    <td>{order.email}</td>
                    <td>{formatCents(order.totalCents)}</td>
                    <td>
                      <span className={`status status-${order.status}`}>{label(order.status)}</span>
                    </td>
                    <td>{formatDate(order.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="stat">
      <p className="stat-label">{label}</p>
      <p className="stat-value">{value}</p>
    </div>
  );
}

function label(status: string) {
  return status.replace(/_/g, " ");
}
