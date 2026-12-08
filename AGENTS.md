<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

<!-- BEGIN:rime-project -->

# Rime — project guide for agents

Rime is a menswear storefront plus a back-of-house admin. It is meant to be
launched as a real business, so correctness of money, stock and orders matters
more than clever code.

## Repository layout

This is a pnpm workspace monorepo.

```
apps/web        Next.js 16 App Router storefront and admin UI (React 19)
apps/api        Express 5 JSON API — the only thing that talks to Postgres
packages/db     Drizzle schema, migrations and typed repositories (shared)
packages/shared Money/types/constants shared by web and api
```

Never import `apps/api` code into `apps/web` or the reverse. Cross boundaries
only through `packages/*`, or through HTTP.

## Stack decisions (already made — do not relitigate)

- Database: PostgreSQL on **Neon** in production. Drizzle ORM. The API is the
  only writer. The storefront reads products through the API, never directly.
- Tests use **PGlite** (in-process Postgres). Tests must never require a live
  Neon instance or network access.
- Cache / sessions / rate limits: **Upstash Redis** in production
  (`UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`). Locally, fall back to
  an in-memory implementation behind the same interface, so the app runs with
  no cloud account.
- Payments: Stripe Checkout. The **webhook is the only source of truth** for a
  paid order. The success page and the browser are not.
- Auth: real user accounts. Passwords hashed with argon2. Sessions in an
  httpOnly, SameSite=Lax cookie holding a signed JWT (`jose`). Roles:
  `customer` and `admin`. Every admin route checks the role server-side.
- Deploy: Vercel. Express is detected as a serverless function; use
  `@neondatabase/serverless` (HTTP, `drizzle-orm/neon-http`) and
  `@upstash/redis` (REST) so no long-lived sockets are required.

## Non-negotiable rules

1. **Money is integer cents.** Never use floating point for prices, totals,
   refunds or dashboard revenue. Format only at the edge with
   `lib/format`/`packages/shared`.
2. **Stock is per variant** (product × size). Every stock change is a single
   transaction or a single atomic predicate update (`WHERE stock >= qty`). A
   checkout that cannot reserve stock must fail with 409 and change nothing.
3. **Prices are server-side truth.** Never trust a price, total, or discount
   sent by the browser. Recompute from the database when creating an order.
4. **Authorisation is checked in the handler**, not just by hiding UI. An
   unauthenticated request to an admin endpoint is 401; a customer is 403.
5. **No secrets in the client bundle.** Only `NEXT_PUBLIC_*` may be read in the
   web app. Stripe secret key, database URL, JWT secret and Redis token live in
   the API only.
6. **Validate every request body** with zod at the API boundary.
7. **All user-supplied HTML is escaped.** No `dangerouslySetInnerHTML` except
   for JSON-LD built from typed data.
8. **Every mutation writes to `audit_log`** with actor, action, entity and a
   short human-readable summary.
9. Never hard-delete a product referenced by an order — archive it
   (`archived_at`). Deletion is only allowed for never-ordered products.
10. Cancel and refund restock. Approving an order never changes stock; it is a
    fulfilment step after payment.

## Coding conventions

- TypeScript strict. No `any` in committed code; use `unknown` + a zod schema.
- Plain-English comments. Explain *why*, not *what*. No decorative comment
  banners.
- The design system is hand-written CSS in `app/globals.css`. Reuse existing
  tokens (`--ink`, `--paper`, `--pine`, `--line`, `--ease`, …) and component
  classes. Do not add a UI library or Tailwind.
- Client components only when interaction requires it (`"use client"`).
  Everything else stays a server component.
- Accessible by default: keyboard reachable, visible focus, `aria-live` for
  quantity and error changes, respect `prefers-reduced-motion`.
- No emoji in UI copy. No "✨", no gradient text, no glow effects.

## Commands

```bash
pnpm dev          # web + api together
pnpm dev:web      # next dev
pnpm dev:api      # tsx watch apps/api
pnpm build        # build everything
pnpm typecheck    # tsc --noEmit across packages
pnpm lint         # eslint flat config
pnpm test         # vitest (unit + api integration against PGlite)
pnpm test:e2e     # playwright
pnpm db:generate  # drizzle-kit generate
pnpm db:migrate   # drizzle-kit migrate (uses DATABASE_URL)
pnpm db:seed      # seed catalogue + admin user
```

If a script does not exist yet, create it in `package.json` rather than
running an equivalent one-off command that future agents will not know about.

## Committing

One task, one commit. Write it like a human engineer would:

```
Add per-size stock reservation to checkout

Checkout now reserves stock inside a single transaction so two buyers
cannot take the last pair of boots. If reservation fails the order is
not created and the API returns 409.
```

- Imperative subject, under 70 characters, no type prefixes like `feat:`.
- A short plain-English body explaining the change and the reasoning.
- No emoji, no AI attribution trailers, no "generated by" lines.

## Where to look first

- Product/catalogue shape: `packages/db/schema.ts`
- Money helpers and thresholds: `packages/shared`
- Storefront design tokens and component classes: `apps/web/app/globals.css`
- Existing Stripe wiring to migrate behind the API: `apps/web/app/api/checkout`
- Architecture decisions: `.squad/adr/`

<!-- END:rime-project -->
