"use client";

import { useState } from "react";
import { ArrowIcon, CheckIcon } from "@/components/icons";

/**
 * Contact form. Messages are stored in the database and read in the admin
 * inbox; no email provider is involved.
 */
export function ContactForm() {
  const [form, setForm] = useState({ name: "", email: "", message: "" });
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setState("sending");
    setError(null);
    try {
      const response = await fetch("/api/proxy/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!response.ok) {
        const data = (await response.json()) as { error?: string };
        throw new Error(data.error ?? "That did not send.");
      }
      setState("done");
      setForm({ name: "", email: "", message: "" });
    } catch (err) {
      setState("error");
      setError(err instanceof Error ? err.message : "That did not send.");
    }
  }

  if (state === "done") {
    return (
      <div className="contact-done" role="status">
        <CheckIcon className="icon" />
        <h2>Thank you — message received.</h2>
        <p>We will reply within one business day.</p>
      </div>
    );
  }

  return (
    <form className="contact-form" onSubmit={submit}>
      <label>
        <span>Name</span>
        <input
          required
          value={form.name}
          onChange={(event) => setForm({ ...form, name: event.target.value })}
          autoComplete="name"
        />
      </label>
      <label>
        <span>Email</span>
        <input
          required
          type="email"
          value={form.email}
          onChange={(event) => setForm({ ...form, email: event.target.value })}
          autoComplete="email"
        />
      </label>
      <label>
        <span>Message</span>
        <textarea
          required
          rows={6}
          minLength={10}
          value={form.message}
          onChange={(event) => setForm({ ...form, message: event.target.value })}
        />
      </label>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="button button-solid" disabled={state === "sending"}>
        {state === "sending" ? "Sending…" : "Send message"}
        <ArrowIcon className="icon-sm" />
      </button>
    </form>
  );
}
