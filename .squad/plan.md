# Plan — Rime storefront, API and admin

Every task is one commit. Ownership sets are disjoint. Tasks marked `[seq]` must
run alone; everything else in a batch can run in parallel.

## Phases

| Phase | Tasks | Ends when |
|---|---|---|
| 0 Foundation | T01–T04 | workspace, shared, schema, migrations, seed |
| 1 API core | T05–T09 | auth, catalogue, checkout, orders, dashboard |
| 2 API extras | T10–T13 | accounts, merch, email, cron |
| 3 Storefront | T14–T20 | API-backed catalogue, UX, content pages |
| 4 Surfaces | T21–T24 | account UI, admin UI |
| 5 Assurance | T25–T28 | tests, e2e, a11y, perf |

## Task table

| # | Task | Owner | Files owned | Traces | Depends | Commit |
|---|---|---|---|---|---|---|
| T01 | Workspace scaffold | backend | `package.json`, `pnpm-workspace.yaml`, `apps/*/package.json`, tsconfigs, `.gitignore` | J1–J3 | — | `Restructure the site as a pnpm workspace` |
| T02 | Shared money, types, schemas | backend | `packages/shared/**` | B, C, E | T01 | `Add shared money helpers and validation schemas` |
| T03 | Database schema | backend | `packages/db/src/schema.ts`, `drizzle.config.ts` | K1, data model | T02 | `Add the database schema for catalogue, orders and accounts` |
| T04 | Migrations + checkout function + seed | backend | `packages/db/migrations/**`, `src/migrate.ts`, `src/seed.ts` | D3–D5, E5, E11 | T03 | `Add the atomic checkout function and seed the catalogue` |
| T05 | API skeleton | backend | `apps/api/src/{index,server,app}.ts`, `config.ts`, `errors.ts` | K1 | T04 | `Add the Express API skeleton with health check` |
| T06 | DB + Redis clients | backend | `apps/api/src/{db,redis,cache}.ts` | H1–H4 | T05 | `Add database and cache clients with a local fallback` |
| T07 | Auth: hashing, sessions, CSRF, roles | backend | `apps/api/src/auth/**` | F1–F10 | T06 | `Add password auth with signed sessions and role checks` |
| T08 | Catalogue endpoints | backend | `apps/api/src/routes/catalogue.ts` | A, B, C | T06 | `Add public catalogue endpoints with search and filters` |
| T09 | Checkout, stock, Stripe, webhook | backend | `apps/api/src/routes/{checkout,webhook}.ts` | D, E | T04, T07 | `Add checkout with atomic stock reservation and Stripe webhook` |
| T10 | Orders admin | backend | `apps/api/src/routes/admin-orders.ts` | F | T09 | `Add admin order list, approve, cancel and fulfil` |
| T11 | Dashboard metrics | backend | `apps/api/src/routes/admin-dashboard.ts` | J | T10 | `Add the sales dashboard with day, month and year totals` |
| T12 | Products admin | backend | `apps/api/src/routes/admin-products.ts` | B, D | T10 | `Add admin product create, edit, archive and delete` |
| T13 | Accounts, wishlist, addresses, loyalty | backend | `apps/api/src/routes/{account,wishlist,addresses,loyalty}.ts` | G | T07 | `Add customer accounts, wishlists, addresses and loyalty` |
| T14 | Reviews, newsletter, discounts | backend | `apps/api/src/routes/{reviews,newsletter,discounts}.ts` | E, H | T09 | `Add reviews, newsletter signups and discount codes` |
| T15 | Email outbox + Resend | backend | `apps/api/src/email/**` | I | T09 | `Add transactional email with an idempotent outbox` |
| T16 | Expiry sweep + cron | backend | `apps/api/src/jobs/**`, `vercel.json` | D8 | T09 | `Release stock from unpaid orders after thirty minutes` |
| T17 | Storefront data layer | frontend | `apps/web/lib/api.ts`, `lib/products.ts` | A, B | T08 | `Read the catalogue from the API instead of the code` |
| T18 | Product card hover and price overlay | frontend | `apps/web/components/product-card.tsx`, `app/globals.css` | D1, D2 | T17 | `Add price overlay and hover add to bag on product cards` |
| T19 | Shop search, filters, sort | frontend | `apps/web/app/shop/**`, `components/filters.tsx` | C1–C5 | T17 | `Add search, size and price filters to the shop` |
| T20 | Content pages | frontend | `apps/web/app/(content)/**`, `lib/content.ts` | A1–A3 | T17 | `Add the missing content, legal and journal pages` |
| T21 | Auth UI | frontend | `apps/web/app/(auth)/**`, `lib/session.ts` | F1, G1 | T07 | `Add login, signup and logout pages` |
| T22 | Account pages | frontend | `apps/web/app/account/**` | G9–G13 | T13, T21 | `Add order history, wishlist, addresses and points pages` |
| T23 | Admin UI | frontend | `apps/web/app/admin/**` | D, E, F, J | T10–T12 | `Add the admin panel for products, orders and dashboard` |
| T24 | PDP stocks, reviews, related | frontend | `apps/web/app/product/**`, `components/*` | B, H | T17, T14 | `Show stock, reviews and sale prices on product pages` |
| T25 | Unit tests: money, shared | test | `packages/shared/**/*.test.ts` | B, E | T02 | `Test the money and pricing helpers` |
| T26 | API integration tests on PGlite | test | `apps/api/**/*.test.ts`, `test/helpers.ts` | C, D, E, F, G | T09–T14 | `Test the API against an in-memory Postgres` |
| T27 | E2E critical journeys | test | `apps/web/e2e/**`, `playwright.config.ts` | logged in/out flows | T18–T23 | `Add end to end tests for browse, checkout and admin` |
| T28 | Accessibility and performance pass | frontend | `app/globals.css`, metadata files | I | T20–T24 | `Tighten metadata, focus states and reduced motion` |

## Decisions carried in

- `rime_checkout(jsonb)` is the atomic unit: header, guarded decrements, items, discount,
  loyalty. `RIME1` maps to HTTP 409 with the failing line named. Proven in
  `wayfinder/atomic-stock/`.
- `db.transaction()` is unavailable on neon-http; never call it.
- Money is integer cents everywhere; format at render only.
- Roles `customer` and `admin`; every admin handler checks the role.
- Guest checkout allowed; accounts optional.
- Tax out of scope; no tracking numbers; contact form stores to the DB.
- 24 products from 12 photos; slugs preserved for SEO.

## Risk notes

- PGlite cannot test row locks. T26 covers logic; the concurrency claim needs a Neon
  branch run and is recorded as unverified until then.
- Vercel cold starts: Redis and DB clients must be created lazily per request.
- The admin UI is the largest single task; if it grows, split by surface
  (products, orders, dashboard) into separate commits under T23.
