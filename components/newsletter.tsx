"use client";

import { useState } from "react";
import { ArrowIcon, CheckIcon } from "@/components/icons";

export function Newsletter() {
  const [email, setEmail] = useState("");
  const [done, setDone] = useState(false);

  return (
    <div className="newsletter">
      <div className="newsletter-copy">
        <p className="eyebrow">The Dispatch</p>
        <h2>Notes on winter, twice a month.</h2>
        <p>
          New releases, field notes, and the occasional repair guide. No noise.
        </p>
      </div>
      <form
        className="newsletter-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (!email) return;
          setDone(true);
        }}
      >
        {done ? (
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
            <button type="submit" className="newsletter-submit" aria-label="Subscribe">
              Join
              <ArrowIcon className="icon-sm" />
            </button>
          </>
        )}
      </form>
    </div>
  );
}
