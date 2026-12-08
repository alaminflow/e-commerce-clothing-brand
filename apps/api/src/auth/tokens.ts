import argon2 from "argon2";
import { SignJWT, jwtVerify } from "jose";
import type { Role } from "@rime/shared";

/**
 * Password hashing and session tokens.
 *
 * Sessions are a signed JWT in an httpOnly cookie. The JWT carries only the
 * user id and role, so it can never be used to read or change data that the
 * database has not authorised on the current request.
 */

const ARGON_OPTIONS = {
  type: argon2.argon2id,
  memoryCost: 19_456, // 19 MiB, the OWASP minimum for argon2id
  timeCost: 2,
  parallelism: 1,
} as const;

export function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, ARGON_OPTIONS);
}

export async function verifyPassword(hash: string, password: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, password);
  } catch {
    return false;
  }
}

export const SESSION_COOKIE = "rime_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;

export type SessionPayload = {
  userId: string;
  role: Role;
};

function secretKey(): Uint8Array {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("SESSION_SECRET must be at least 32 characters.");
  }
  return new TextEncoder().encode(secret);
}

export async function createSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({ role: payload.role })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.userId)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(secretKey());
}

export async function readSessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, secretKey(), { algorithms: ["HS256"] });
    const userId = payload.sub;
    const role = payload.role;
    if (typeof userId !== "string") return null;
    if (role !== "admin" && role !== "customer") return null;
    return { userId, role };
  } catch {
    return null;
  }
}

/** The cookie attributes every session cookie must carry. */
export function sessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  };
}

/**
 * CSRF: state-changing requests must come from an allowed origin, and must
 * carry a token that matches a non-httpOnly cookie (double submit). The
 * session cookie alone is not enough.
 */
export const CSRF_COOKIE = "rime_csrf";
export const CSRF_HEADER = "x-rime-csrf";
