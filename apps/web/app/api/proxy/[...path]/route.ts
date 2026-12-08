import { NextResponse } from "next/server";

/**
 * A same-origin proxy to the Express API.
 *
 * The browser talks only to this Next.js origin, so the session cookie stays
 * first-party and no CORS preflight is needed. Server-to-server, this forwards
 * the request (including cookies) to the API, which still enforces auth and
 * CSRF itself.
 */

const API_BASE =
  process.env.API_BASE_URL ??
  process.env.NEXT_PUBLIC_API_URL ??
  "http://localhost:4000";

type Context = { params: Promise<{ path: string[] }> };

async function forward(request: Request, context: Context) {
  const { path } = await context.params;
  const target = `${API_BASE}/${path.join("/")}`;

  const incoming = new URL(request.url);
  const url = `${target}${incoming.search}`;

  const headers = new Headers();
  for (const name of ["content-type", "cookie", "origin", "x-rime-csrf"]) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }

  const method = request.method;
  const body =
    method === "GET" || method === "HEAD" ? undefined : await request.text();

  const response = await fetch(url, {
    method,
    headers,
    body,
    redirect: "manual",
    cache: "no-store",
  });

  const payload = await response.text();
  const result = new NextResponse(payload, { status: response.status });

  // Pass Set-Cookie through untouched so the session cookie lands on this
  // origin, which is what keeps it first-party.
  const setCookie = response.headers.getSetCookie?.() ?? [];
  for (const cookie of setCookie) {
    result.headers.append("set-cookie", cookie);
  }
  result.headers.set("content-type", response.headers.get("content-type") ?? "application/json");

  return result;
}

export const GET = forward;
export const POST = forward;
export const PATCH = forward;
export const DELETE = forward;
export const PUT = forward;
