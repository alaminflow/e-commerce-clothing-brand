"use client";

import { useCallback, useEffect, useState } from "react";
import { api, formatDate } from "@/lib/client-api";

/**
 * Review moderation. Only approved reviews are public, so this is the gate
 * between a customer's words and the product page.
 */

type PendingReview = {
  id: string;
  productName: string;
  productSlug: string;
  rating: number;
  body: string;
  authorEmail: string;
  createdAt: string;
};

export default function AdminReviewsPage() {
  const [reviews, setReviews] = useState<PendingReview[]>([]);
  const [status, setStatus] = useState<"pending" | "approved" | "rejected">("pending");
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const result = await api<{ reviews: PendingReview[] }>(`admin/reviews?status=${status}`);
    if (result.ok) setReviews(result.data.reviews);
    else setError(result.error);
  }, [status]);

  useEffect(() => {
    void load();
  }, [load]);

  async function moderate(id: string, action: "approve" | "reject") {
    const result = await api<{ ok: boolean }>(`admin/reviews/${id}/moderate`, {
      method: "POST",
      body: { action },
    });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    await load();
  }

  return (
    <div className="admin-section">
      <header className="admin-head">
        <div>
          <p className="eyebrow">Moderation</p>
          <h1>Reviews</h1>
        </div>
      </header>

      <div className="filter-group admin-filters">
        {(["pending", "approved", "rejected"] as const).map((value) => (
          <button
            key={value}
            type="button"
            className={`filter-link${status === value ? " is-active" : ""}`}
            onClick={() => setStatus(value)}
          >
            {value}
          </button>
        ))}
      </div>

      {error && <p className="form-error">{error}</p>}

      {reviews.length === 0 ? (
        <p className="admin-muted">Nothing {status}.</p>
      ) : (
        <ul className="admin-review-list">
          {reviews.map((review) => (
            <li key={review.id} className="admin-review">
              <div>
                <p className="review-stars">{"★".repeat(review.rating)}</p>
                <p className="admin-review-product">{review.productName}</p>
                <p className="admin-review-body">{review.body}</p>
                <p className="admin-sub">
                  {review.authorEmail} · {formatDate(review.createdAt)}
                </p>
              </div>
              <div className="admin-actions">
                {status !== "approved" && (
                  <button type="button" className="button button-solid" onClick={() => moderate(review.id, "approve")}>
                    Approve
                  </button>
                )}
                {status !== "rejected" && (
                  <button type="button" className="button" onClick={() => moderate(review.id, "reject")}>
                    Reject
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
