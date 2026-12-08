# Rime

A storefront and back office for a men's winter clothing label: an editorial
shop, a real order pipeline, and an admin panel the owner can run the business
from.

## What is in the repository

```
apps/web      Next.js 16 storefront, content pages, account pages, admin UI
apps/api      Express 5 JSON API; the only writer to the database
packages/db   Drizzle schema, migrations, the atomic checkout function, seed
packages/shared  money helpers, validation schemas, shared types
```

The web app never talks to Postgres. It reads products through the API, which
keeps every price, stock count and authorisation decision in one place.

## Run it locally

```bash
pnpm install
cp .env.example .env.local
pnpm dev
```

`pnpm dev` starts both apps. With no `DATABASE_URL` the API runs on an
in-memory Postgres seeded with the 24-product catalogue, and creates an admin
from `ADMIN_EMAIL` / `ADMIN_PASSWORD` (defaults `admin@rime.studio` /
`change-me-in-production-1`). No Neon account, Redis account or Stripe key is
needed to review the whole flow.

Open http://localhost:3000. Admin is at http://localhost:3000/admin.

## Commands

```bash
pnpm dev          # both apps
pnpm dev:web      # next dev only
pnpm dev:api      # the API only
pnpm typecheck    # tsc across every package
pnpm lint         # eslint
pnpm test         # vitest: db, api, shared, web
pnpm test:e2e     # playwright against real servers
pnpm db:migrate   # apply migrations (needs DATABASE_URL)
pnpm db:seed      # seed catalogue and admin (needs DATABASE_URL)
```

## Payments

Checkout creates an order and reserves stock atomically, then sends the
customer to Stripe. **The Stripe webhook is the only thing that marks an order
paid**; the success page is display only. Without `STRIPE_SECRET_KEY` the shop
runs in demo mode: orders are created and reserved but no money moves and no
email is sent.

## Stock

Stock is tracked per size. Checkout runs one database function that inserts the
order, decrements each variant with a guarded `UPDATE ... WHERE stock >= qty`,
and rolls everything back if any line fails. That mechanism, including the
multi-CTE approach that looks correct but leaks stock, is documented and proven
in `wayfinder/atomic-stock/`.

## Email

Order confirmations and shipment notices go through Resend. Every message is
written to an `email_outbox` row first; a unique key on `(order_id, kind)` means
a replayed webhook cannot send twice. With no API key the row is stored and left
unsent.

## Accounts

Guest checkout is the default. Accounts are optional and add order history,
a wishlist, saved addresses and points. Passwords are hashed with argon2id and
sessions are a signed JWT in an httpOnly cookie. Admin routes check the role
server-side, not just in the UI.

## Deploying

Set the environment variables listed in `.env.example` in Vercel, run
`pnpm db:migrate` once against the Neon database, and deploy. The Express app is
detected as a serverless function. `.squad/release.md` carries the full
pre-launch checklist, including the one test that still needs a Neon branch
before the no-oversell guarantee can be called verified in production.
