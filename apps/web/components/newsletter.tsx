"use client";

import { useState } from "react";
import { ArrowIcon, CheckIcon } from "@/components/icons";

/**
 * Newsletter signup. Posts to the API, which stores the email once whether or
 * not it was already on the list.
 */
export function Newsletter() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!email) return;
    setState("sending");
    try {
      const response = await fetch("/api/proxy/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      setState(response.ok ? "done" : "error");
    } catch {
      setState("error");
    }
  }

  return (
    <div className="newsletter">
      <div className="newsletter-copy">
        <p className="eyebrow">The Dispatch</p>
        <h2>Notes on winter, twice a month.</h2>
        <p>New releases, field notes, and the occasional repair guide. No noise.</p>
      </div>
      <form className="newsletter-form" onSubmit={submit}>
        {state === "done" ? (
          <p className="newsletter-done" role="status">
            <CheckIcon className="icon-sm" />
            You&apos;re on the list.
          </p>
        ) : (
          <>
            <label htmlFor="newsletter-email" className="visually-hidden">
              Email address
            </label>
            <input
              id="newsletter-email"
              type="email"
              required
              placeholder="Email address"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
            />
            <button
              type="submit"
              className="newsletter-submit"
              aria-label="Subscribe"
              disabled={state === "sending"}
            >
              {state === "sending" ? "Joining…" : "Join"}
              <ArrowIcon className="icon-sm" />
            </button>
          </>
        )}
      </form>
      {state === "error" && (
        <p className="form-error" role="alert">
          That did not work. Try again in a moment.
        </p>
      )}
    </div>
  );
}
