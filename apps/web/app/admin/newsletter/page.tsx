"use client";

import { useEffect, useState } from "react";
import { api, formatDate } from "@/lib/client-api";

/** Newsletter subscribers with a CSV export. */
export default function AdminNewsletterPage() {
  const [data, setData] = useState<{
    count: number;
    subscribers: Array<{ email: string; createdAt: string }>;
    csv: string;
  } | null>(null);

  useEffect(() => {
    api<typeof data>("admin/newsletter").then((result) => {
      if (result.ok) setData(result.data);
    });
  }, []);

  function download() {
    if (!data) return;
    const blob = new Blob([data.csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "rime-newsletter.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="admin-section">
      <header className="admin-head">
        <div>
          <p className="eyebrow">Audience</p>
          <h1>Newsletter</h1>
        </div>
        <button type="button" className="button" onClick={download} disabled={!data}>
          Export CSV
        </button>
      </header>

      {!data ? (
        <p className="admin-muted">Loading…</p>
      ) : (
        <>
          <p className="admin-muted">{data.count} subscribers.</p>
          <table className="admin-table">
            <thead>
              <tr>
                <th>Email</th>
                <th>Joined</th>
              </tr>
            </thead>
            <tbody>
              {data.subscribers.map((subscriber) => (
                <tr key={subscriber.email}>
                  <td>{subscriber.email}</td>
                  <td>{formatDate(subscriber.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </div>
  );
}
