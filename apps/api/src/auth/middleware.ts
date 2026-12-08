import type { NextFunction, Request, Response } from "express";
import { CSRF_COOKIE, CSRF_HEADER, readSessionToken, SESSION_COOKIE } from "./tokens";

export type AuthedRequest = Request & {
  user?: { userId: string; role: "customer" | "admin" };
};

/** Reads the session cookie and attaches the user, if the token is valid. */
export async function loadUser(
  request: AuthedRequest,
  _response: Response,
  next: NextFunction,
) {
  const token = request.cookies?.[SESSION_COOKIE];
  if (!token) return next();
  const session = await readSessionToken(token);
  if (session) request.user = session;
  return next();
}

/** 401 when there is no session at all. */
export function requireUser(request: AuthedRequest, response: Response, next: NextFunction) {
  if (!request.user) {
    response.status(401).json({ error: "Sign in to continue." });
    return;
  }
  next();
}

/** 401 unauthenticated, 403 for a signed-in customer. */
export function requireAdmin(request: AuthedRequest, response: Response, next: NextFunction) {
  if (!request.user) {
    response.status(401).json({ error: "Sign in to continue." });
    return;
  }
  if (request.user.role !== "admin") {
    response.status(403).json({ error: "That action needs an admin account." });
    return;
  }
  next();
}

/**
 * Rejects a state-changing request whose origin is not allowed, or whose CSRF
 * token is missing or mismatched. This stops a third-party site from making a
 * signed-in browser submit a mutation.
 */
export function verifyCsrf(request: Request, response: Response, next: NextFunction) {
  const safeMethods = new Set(["GET", "HEAD", "OPTIONS"]);
  if (safeMethods.has(request.method)) return next();

  const origin = request.headers.origin;
  const allowed = (process.env.WEB_ORIGIN ?? "http://localhost:3000")
    .split(",")
    .map((value) => value.trim());

  if (origin && !allowed.includes(origin)) {
    response.status(403).json({ error: "Request came from an unexpected origin." });
    return;
  }

  const cookieToken = request.cookies?.[CSRF_COOKIE];
  const headerToken = request.headers[CSRF_HEADER];

  // A guest checkout has no session yet, so it is protected by the origin
  // check alone. Once a session exists, the double-submit token is required.
  const hasSession = Boolean(request.cookies?.[SESSION_COOKIE]);
  if (hasSession && (!cookieToken || !headerToken || cookieToken !== headerToken)) {
    response.status(403).json({ error: "Missing or invalid CSRF token." });
    return;
  }

  next();
}
