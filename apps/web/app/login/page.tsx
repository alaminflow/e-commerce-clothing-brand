"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { api, setCsrfToken } from "@/lib/client-api";

/**
 * Sign in. Accounts are optional for shopping; this page exists for customers
 * who want their order history and for the owner reaching the admin.
 */
function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next") ?? "/account";
  const denied = params.get("denied") === "1";

  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState<string | null>(denied ? "That account is not an admin." : null);
  const [sending, setSending] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setSending(true);
    setError(null);

    const result = await api<{ csrfToken: string; user: { role: string } }>("auth/login", {
      method: "POST",
      body: form,
    });

    if (!result.ok) {
      setError(result.error);
      setSending(false);
      return;
    }

    setCsrfToken(result.data.csrfToken);
    router.push(next);
  }

  return (
    <div className="shell auth-page">
      <div className="auth-card">
        <p className="eyebrow">Welcome back</p>
        <h1>Sign in.</h1>
        <p className="legal-lead">
          Shopping does not need an account. Sign in to see your orders, saved
          addresses and points.
        </p>

        <form className="auth-form" onSubmit={submit}>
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
              autoComplete="current-password"
              value={form.password}
              onChange={(event) => setForm({ ...form, password: event.target.value })}
            />
          </label>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="button button-solid button-block" disabled={sending}>
            {sending ? "Signing in…" : "Sign in"}
          </button>
        </form>

        <p className="auth-alt">
          New here? <Link href="/register">Create an account</Link>
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="shell auth-page">Loading…</div>}>
      <LoginForm />
    </Suspense>
  );
}
