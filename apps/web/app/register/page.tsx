"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, setCsrfToken } from "@/lib/client-api";

/**
 * Create an account. Names are optional, so someone can sign up with an email
 * and password alone; a name is only used for the greeting.
 */
export default function RegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    email: "",
    password: "",
    firstName: "",
    lastName: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setSending(true);
    setError(null);

    const result = await api<{ csrfToken: string }>("auth/signup", {
      method: "POST",
      body: {
        email: form.email,
        password: form.password,
        firstName: form.firstName || undefined,
        lastName: form.lastName || undefined,
      },
    });

    if (!result.ok) {
      setError(result.error);
      setSending(false);
      return;
    }

    setCsrfToken(result.data.csrfToken);
    router.push("/account");
  }

  return (
    <div className="shell auth-page">
      <div className="auth-card">
        <p className="eyebrow">Join Rime</p>
        <h1>Create an account.</h1>
        <p className="legal-lead">
          Optional, but useful: order history, saved addresses and points on every
          order.
        </p>

        <form className="auth-form" onSubmit={submit}>
          <div className="auth-row">
            <label>
              <span>First name (optional)</span>
              <input
                autoComplete="given-name"
                value={form.firstName}
                onChange={(event) => setForm({ ...form, firstName: event.target.value })}
              />
            </label>
            <label>
              <span>Last name (optional)</span>
              <input
                autoComplete="family-name"
                value={form.lastName}
                onChange={(event) => setForm({ ...form, lastName: event.target.value })}
              />
            </label>
          </div>
          <label>
            <span>Email</span>
            <input
              type="email"
              required
              autoComplete="email"
              value={form.email}
              onChange={(event) => setForm({ ...form, email: event.target.value })}
            />
          </label>
          <label>
            <span>Password</span>
            <input
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={form.password}
              onChange={(event) => setForm({ ...form, password: event.target.value })}
            />
            <em className="form-hint">At least 8 characters, with a letter and a number.</em>
          </label>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="button button-solid button-block" disabled={sending}>
            {sending ? "Creating…" : "Create account"}
          </button>
        </form>

        <p className="auth-alt">
          Already have one? <Link href="/login">Sign in</Link>
        </p>
      </div>
    </div>
  );
}
