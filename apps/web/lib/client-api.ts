"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";

/**
 * A small fetch helper for client pages. It talks to the same-origin proxy and
 * carries the CSRF token the API requires for state-changing requests.
 */

export type ApiResult<T> = { ok: true; data: T } | { ok: false; status: number; error: string };

let csrfToken: string | null = null;

export function setCsrfToken(token: string | null) {
  csrfToken = token;
}

function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

export async function api<T>(
  path: string,
  options: { method?: string; body?: unknown } = {},
): Promise<ApiResult<T>> {
  const method = options.method ?? "GET";
  const headers: Record<string, string> = {};
  if (options.body !== undefined) headers["Content-Type"] = "application/json";

  if (method !== "GET") {
    const token = csrfToken ?? readCookie("rime_csrf");
    if (token) headers["x-rime-csrf"] = token;
  }

  try {
    const response = await fetch(`/api/proxy/${path.replace(/^\/+/, "")}`, {
      method,
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      cache: "no-store",
    });

    const text = await response.text();
    const data = text ? JSON.parse(text) : {};

    if (response.status === 401) {
      return { ok: false, status: 401, error: data.error ?? "Please sign in." };
    }
    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        error: data.error ?? `Request failed (${response.status}).`,
      };
    }
    return { ok: true, data: data as T };
  } catch {
    return { ok: false, status: 0, error: "Could not reach the server." };
  }
}

export type SessionUser = {
  id: string;
  email: string;
  role: "customer" | "admin";
  firstName: string | null;
  lastName: string | null;
};

/**
 * Loads the current session and, unless `allowCustomer`, sends a non-admin to
 * the login page. The API still enforces the role; this only decides what to
 * render.
 */
export function useSession(options: { requireAdmin?: boolean } = {}) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const pathname = usePathname();

  const refresh = useCallback(async () => {
    const result = await api<{ user: SessionUser }>("auth/me");
    if (!result.ok) {
      setUser(null);
      setLoading(false);
      if (result.status === 401) router.push(`/login?next=${encodeURIComponent(pathname)}`);
      return null;
    }
    if (options.requireAdmin && result.data.user.role !== "admin") {
      setUser(result.data.user);
      setLoading(false);
      router.push("/login?next=/admin&denied=1");
      return null;
    }
    setUser(result.data.user);
    setLoading(false);
    return result.data.user;
  }, [options.requireAdmin, pathname, router]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { user, loading, refresh };
}

export function formatCents(cents: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(cents / 100);
}

export function formatDate(value: string | null): string {
  if (!value) return "—";
  return new Date(value).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
