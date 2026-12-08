"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client-api";
import { HeartIcon } from "@/components/icons";

/**
 * Wishlist toggle.
 *
 * A signed-out visitor is sent to the login page rather than the action
 * silently failing. Wishlists need an account because they are stored per
 * user, and the API enforces that.
 */
export function WishlistButton({ productId, name }: { productId: string; name: string }) {
  const router = useRouter();
  const [saved, setSaved] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api<{ items: Array<{ id: string }> }>("account/wishlist").then((result) => {
      if (cancelled) return;
      if (!result.ok) {
        // 401 simply means not signed in: leave the heart neutral.
        setSaved(false);
        return;
      }
      setSaved(result.data.items.some((item) => item.id === productId));
    });
    return () => {
      cancelled = true;
    };
  }, [productId]);

  async function toggle(event: React.MouseEvent) {
    event.preventDefault();
    event.stopPropagation();
    if (busy) return;

    setBusy(true);
    const next = !saved;
    const result = next
      ? await api(`account/wishlist/${productId}`, { method: "POST" })
      : await api(`account/wishlist/${productId}`, { method: "DELETE" });

    if (!result.ok && result.status === 401) {
      router.push(`/login?next=${encodeURIComponent(window.location.pathname)}`);
      return;
    }
    if (result.ok) setSaved(next);
    setBusy(false);
  }

  return (
    <button
      type="button"
      className={`wishlist-toggle${saved ? " is-saved" : ""}`}
      aria-label={saved ? `Remove ${name} from wishlist` : `Save ${name} to wishlist`}
      aria-pressed={Boolean(saved)}
      onClick={toggle}
      disabled={busy}
    >
      <HeartIcon className="icon-sm" filled={Boolean(saved)} />
    </button>
  );
}
