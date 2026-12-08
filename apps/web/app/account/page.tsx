"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/client-api";

/** Account overview: balance and a few shortcuts. */
export default function AccountPage() {
  const [data, setData] = useState<{
    user: { email: string; firstName: string | null; lastName: string | null };
    pointsBalance: number;
  } | null>(null);

  useEffect(() => {
    api<typeof data>("account").then((result) => {
      if (result.ok) setData(result.data);
    });
  }, []);

  if (!data) return <p className="admin-muted">Loading…</p>;

  const name = data.user.firstName ?? data.user.email.split("@")[0];

  return (
    <div className="admin-section">
      <header className="admin-head">
        <div>
          <p className="eyebrow">Overview</p>
          <h1>Hello, {name}.</h1>
        </div>
      </header>

      <div className="stat-grid">
        <div className="stat">
          <p className="stat-label">Points balance</p>
          <p className="stat-value">{data.pointsBalance}</p>
        </div>
        <div className="stat">
          <p className="stat-label">Email</p>
          <p className="stat-value stat-value-small">{data.user.email}</p>
        </div>
      </div>

      <div className="account-shortcuts">
        <Link href="/account/orders" className="account-shortcut">
          <h2>Orders</h2>
          <p>See what you have bought and where it is.</p>
        </Link>
        <Link href="/account/wishlist" className="account-shortcut">
          <h2>Wishlist</h2>
          <p>The pieces you have your eye on.</p>
        </Link>
        <Link href="/account/addresses" className="account-shortcut">
          <h2>Addresses</h2>
          <p>Save an address so checkout is quicker.</p>
        </Link>
      </div>
    </div>
  );
}
