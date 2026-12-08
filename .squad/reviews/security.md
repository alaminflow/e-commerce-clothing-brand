# Security review — notes

## Controls in place

- **Authentication.** argon2id with the OWASP minimum memory cost, sessions as a
  `jose` HS256 JWT in an `HttpOnly`, `SameSite=Lax`, `Secure`-in-production
  cookie. Logout clears both cookies.
- **Authorisation.** `requireAdmin` runs on the whole admin router. Account
  routes scope every query by the session user id; reading another user's order
  returns 404, not 403, so ids cannot be probed.
- **CSRF.** A state-changing request from a disallowed origin is rejected, and a
  signed-in session also needs the double-submit token. Guest checkout is
  protected by the origin check.
- **Injection.** Every query is parameterised. User content is escaped before it
  enters email HTML.
- **Secrets.** `RESEND_API_KEY`, `STRIPE_SECRET_KEY`, `SESSION_SECRET` and the
  database URL are read only in the API. The storefront reads `NEXT_PUBLIC_*`
  only, and the API proxy forwards no secrets to the browser.
- **Rate limits.** Login attempts are limited per email; discount lookups are
  limited per IP.

## Risks to watch

- The in-memory cache fallback does not share rate-limit state across serverless
  instances. Production must set Upstash, or brute-force protection weakens.
- Stripe webhook handling assumes `STRIPE_WEBHOOK_SECRET` is set; without it the
  endpoint returns 503 rather than trusting an unverified payload.
- No password reset flow exists. Losing the admin password currently means
  reseeding, which is acceptable for a single-owner shop but should be noted.

## Not requested, not built

- 2FA, SSO, account lockout beyond the rate limit, and audit export.
