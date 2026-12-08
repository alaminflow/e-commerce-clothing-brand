import { Router } from "express";
import { signupSchema, loginSchema } from "@rime/shared";
import { getDatabase } from "../db";
import { hashPassword, verifyPassword, createSessionToken, readSessionToken, SESSION_COOKIE, CSRF_COOKIE, sessionCookieOptions } from "../auth/tokens";
import { loadUser, type AuthedRequest } from "../auth/middleware";
import { sendError, sendValidationError } from "../http";
import { getCache, randomToken } from "../cache";

/**
 * Sign up, sign in, sign out, and "who am I".
 *
 * Accounts are optional: a guest can shop and check out without one. Login is
 * rate limited per email to slow down password guessing.
 */

const LOGIN_WINDOW_SECONDS = 15 * 60;
const LOGIN_MAX_ATTEMPTS = 10;

export const authRouter: Router = Router();

authRouter.post("/signup", async (request, response) => {
  const parsed = signupSchema.safeParse(request.body);
  if (!parsed.success) return sendValidationError(response, parsed.error);

  const { email, password, firstName, lastName } = parsed.data;
  const db = await getDatabase();

  const existing = await db.execute("select id from users where email = $1", [email]);
  if (existing.length > 0) {
    return sendError(response, 409, "An account with that email already exists.");
  }

  const hash = await hashPassword(password);
  const created = await db.execute(
    `insert into users (email, password_hash, role, first_name, last_name)
     values ($1, $2, 'customer', $3, $4) returning id`,
    [email, hash, firstName ?? null, lastName ?? null],
  );

  const userId = String(created[0].id);
  const token = await createSessionToken({ userId, role: "customer" });
  const csrf = randomToken(24);

  response.cookie(SESSION_COOKIE, token, sessionCookieOptions());
  response.cookie(CSRF_COOKIE, csrf, { ...sessionCookieOptions(), httpOnly: false });
  response.status(201).json({
    user: { id: userId, email, role: "customer", firstName: firstName ?? null, lastName: lastName ?? null },
    csrfToken: csrf,
  });
});

authRouter.post("/login", async (request, response) => {
  const parsed = loginSchema.safeParse(request.body);
  if (!parsed.success) return sendValidationError(response, parsed.error);

  const { email, password } = parsed.data;
  const cache = getCache();
  const attemptKey = `login:attempts:${email}`;
  const attempts = Number((await cache.get(attemptKey)) ?? 0);
  if (attempts >= LOGIN_MAX_ATTEMPTS) {
    return sendError(response, 429, "Too many attempts. Wait a few minutes and try again.");
  }

  const db = await getDatabase();
  const rows = await db.execute(
    "select id, email, password_hash, role, first_name, last_name, disabled_at from users where email = $1",
    [email],
  );
  const user = rows[0];

  const ok =
    user && !user.disabled_at
      ? await verifyPassword(String(user.password_hash), password)
      : false;

  if (!ok) {
    await cache.increment(attemptKey, LOGIN_WINDOW_SECONDS);
    return sendError(response, 401, "That email and password do not match.");
  }

  await cache.delete(attemptKey);
  const token = await createSessionToken({
    userId: String(user.id),
    role: user.role === "admin" ? "admin" : "customer",
  });
  const csrf = randomToken(24);

  response.cookie(SESSION_COOKIE, token, sessionCookieOptions());
  response.cookie(CSRF_COOKIE, csrf, { ...sessionCookieOptions(), httpOnly: false });
  response.json({
    user: {
      id: String(user.id),
      email: String(user.email),
      role: user.role,
      firstName: user.first_name ?? null,
      lastName: user.last_name ?? null,
    },
    csrfToken: csrf,
  });
});

authRouter.post("/logout", (request, response) => {
  const options = sessionCookieOptions();
  response.clearCookie(SESSION_COOKIE, { ...options, maxAge: undefined });
  response.clearCookie(CSRF_COOKIE, { ...options, maxAge: undefined, httpOnly: false });
  response.json({ ok: true });
});

authRouter.get("/me", async (request: AuthedRequest, response) => {
  if (!request.user) return sendError(response, 401, "Not signed in.");

  const db = await getDatabase();
  const rows = await db.execute(
    "select id, email, role, first_name, last_name from users where id = $1",
    [request.user.userId],
  );
  const user = rows[0];
  if (!user) return sendError(response, 401, "Not signed in.");

  response.json({
    user: {
      id: String(user.id),
      email: String(user.email),
      role: user.role,
      firstName: user.first_name ?? null,
      lastName: user.last_name ?? null,
    },
  });
});

export { readSessionToken };
