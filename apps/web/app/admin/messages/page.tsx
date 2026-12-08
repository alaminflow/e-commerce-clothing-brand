"use client";

import { useCallback, useEffect, useState } from "react";
import { api, formatDate } from "@/lib/client-api";

/** The contact inbox. Unread messages are marked when opened. */
export default function AdminMessagesPage() {
  const [messages, setMessages] = useState<
    Array<{
      id: string;
      name: string;
      email: string;
      message: string;
      createdAt: string;
      readAt: string | null;
    }>
  >([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const result = await api<{ messages: typeof messages }>("admin/contact");
    if (result.ok) setMessages(result.data.messages);
    else setError(result.error);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function markRead(id: string) {
    await api(`admin/contact/${id}/read`, { method: "POST" });
    await load();
  }

  const unread = messages.filter((message) => !message.readAt).length;

  return (
    <div className="admin-section">
      <header className="admin-head">
        <div>
          <p className="eyebrow">Inbox</p>
          <h1>Messages</h1>
        </div>
        {unread > 0 && <p className="admin-badge">{unread} unread</p>}
      </header>

      {error && <p className="form-error">{error}</p>}

      {messages.length === 0 ? (
        <p className="admin-muted">No messages yet.</p>
      ) : (
        <ul className="admin-messages">
          {messages.map((message) => (
            <li key={message.id} className={message.readAt ? "" : "is-unread"}>
              <div className="admin-message-head">
                <strong>
                  {message.name} · {message.email}
                </strong>
                <span>{formatDate(message.createdAt)}</span>
              </div>
              <p>{message.message}</p>
              <div className="admin-actions">
                <a href={`mailto:${message.email}`} className="link-quiet">
                  Reply by email
                </a>
                {!message.readAt && (
                  <button type="button" className="link-quiet" onClick={() => markRead(message.id)}>
                    Mark read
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
