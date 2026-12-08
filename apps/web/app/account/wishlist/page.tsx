"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api, formatCents } from "@/lib/client-api";

type WishlistItem = {
  id: string;
  slug: string;
  name: string;
  image: string;
  alt: string;
  priceCents: number;
  salePriceCents: number | null;
  inStock: boolean;
};

export default function WishlistPage() {
  const [items, setItems] = useState<WishlistItem[] | null>(null);

  async function load() {
    const result = await api<{ items: WishlistItem[] }>("account/wishlist");
    if (result.ok) setItems(result.data.items);
  }

  useEffect(() => {
    void load();
  }, []);

  async function remove(productId: string) {
    await api(`account/wishlist/${productId}`, { method: "DELETE" });
    await load();
  }

  if (!items) return <p className="admin-muted">Loading…</p>;

  return (
    <div className="admin-section">
      <header className="admin-head">
        <div>
          <p className="eyebrow">Saved</p>
          <h1>Wishlist</h1>
        </div>
      </header>

      {items.length === 0 ? (
        <div className="empty-state">
          <p>Nothing saved yet. Tap the heart on a piece to keep it here.</p>
          <Link href="/shop" className="button" style={{ marginTop: 20 }}>
            Browse the collection
          </Link>
        </div>
      ) : (
        <ul className="wishlist-grid">
          {items.map((item) => (
            <li key={item.id} className="wishlist-item">
              <Link href={`/product/${item.slug}`} className="wishlist-image">
                <Image src={item.image} alt={item.alt} fill sizes="(max-width: 720px) 50vw, 200px" />
              </Link>
              <Link href={`/product/${item.slug}`} className="wishlist-name">
                {item.name}
              </Link>
              <p className="wishlist-price">
                {formatCents(item.salePriceCents ?? item.priceCents)}
                {!item.inStock && <span className="admin-sub"> · Sold out</span>}
              </p>
              <button type="button" className="link-quiet" onClick={() => remove(item.id)}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
