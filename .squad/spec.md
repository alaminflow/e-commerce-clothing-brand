# Spec — Storefront completion, admin, accounts & merchandising (Rime)

## Problem

Rime is a one-person menswear label whose catalogue is a hard-coded TypeScript module.
Every footer and support link points at `/shop` or opens a `mailto:`, so customers cannot
read shipping, returns, sizing, care, or brand information before buying. The owner cannot
add or edit products, see orders, stock, or revenue, and cannot fulfil anything without
reading Stripe by hand. There is no database, stock control, order lifecycle,
authenticated admin, email, or customer account, so the business cannot launch.

## Users & context

The **owner/operator** runs the label alone from Oslo: she adds products, sets stock per
size and sale prices, creates discount codes, moderates reviews, reads the newsletter
list, checks paid orders, approves and fulfils them, cancels bad orders, and reads a
dashboard. She is not a developer. The **customer** browses on desktop and mobile, wants
price and quick add on the product card, wants to know if her size is in stock, and needs
the trust pages before paying. Checkout is **guest-first**: anyone can buy without an
account. An account is optional and adds order history, wishlists, saved addresses, and
loyalty points.

## Proposed behavior

1. **Content pages.** Every footer/header/support link resolves to a real, indexable page.
   `/journal` has an index and at least three published entries.
2. **Catalogue in the database.** Products and per-size variants live in PostgreSQL; the
   storefront reads them through the Express API, so admin changes need no redeploy. Launch
   catalogue is 24 products, reusing the 12 photographs across colourways.
3. **Stock is per variant.** Adding to cart never reserves stock. Creating an order
   atomically decrements stock or fails with 409. Cancelling restores it.
4. **Orders state machine.** `pending_payment → paid → approved → fulfilled`, plus
   terminal `cancelled` and `refunded`. Approve is explicit and only legal from `paid`.
5. **Stripe webhook is the only payment truth.** The API creates the Checkout Session; a
   signature-verified webhook flips the order to `paid`. The success page is display-only.
   Demo mode is the default when keys are absent: no charge, no `paid` order, no email.
6. **Accounts are optional.** argon2 passwords, `jose` JWT in an `HttpOnly` cookie, roles
   `customer`/`admin`, server-side checks. Guest orders have `user_id` NULL.
7. **Merchandising.** Sale prices, server-side discount codes, moderated reviews, and a
   newsletter list.
8. **Loyalty.** Points ledger earned on paid orders, redeemed at checkout, reversed on
   cancellation or refund. No tiers.
9. **Email.** Resend sends confirmation and shipment notices; a local outbox makes the
   flow testable without an account.
10. **Admin surfaces:** dashboard, products, orders, discount codes, reviews, newsletter,
    contact messages.
11. **Redis** caches the catalogue and rate-limits login and checkout, with an in-memory
    fallback in dev and tests.
12. **Monorepo:** `apps/web` (Next.js 16 storefront + admin), `apps/api` (Express 5 as a
    Vercel Function), `packages/db` (Drizzle schema/migrations/repos), `packages/shared`
    (money + types).

## Acceptance criteria

"API" means the Express service; "storefront" means the Next.js app. Status codes are
exact. All money is integer cents.

### A. Storefront content pages

- [ ] AC-A1 — These return 200 with a non-empty `<h1>` and `<title>`: `/about`, `/journal`, `/journal/<slug>`, `/materials`, `/care`, `/repairs`, `/stockists`, `/stores`, `/shipping`, `/returns`, `/size-guide`, `/contact`, `/faq`, `/privacy`, `/terms`. · verify: `curl -s -o /dev/null -w "%{http_code}"` per path; grep `<h1`/`<title>`.
- [ ] AC-A2 — `/journal` lists >= 3 published entries, each linking to a `/journal/<slug>` returning 200 with >= 200 words of body copy. · verify: count links; open each; count words.
- [ ] AC-A3 — No header or footer link points to `/shop` as a placeholder for a content page; every link labelled About, Journal, Materials, Care, Repairs, Stockists, Stores, Shipping, Returns, Size guide, Contact, FAQ, Privacy, or Terms resolves to its own 200 page. A genuine `mailto:` to the contact email is allowed on `/contact` and in the mobile menu footer; no `mailto:` substitutes for a content page. · verify: extract `href`+label pairs from rendered header/footer; assert no content label maps to `/shop` or `mailto:`; request each href.
- [ ] AC-A4 — `/size-guide` has one measurement table per category with numeric chest/waist/foot values and a note that measurements are cm and inches. · verify: DOM query per category, >= 3 numeric cells each.
- [ ] AC-A5 — `/faq` has >= 8 questions, each answer reachable without JavaScript. · verify: count `details` elements; follow each anchor.
- [ ] AC-A6 — `/privacy` and `/terms` state the legal entity, contact address, data and returns terms, and a visible last-updated date; both are marked as templates pending legal review and contain no "TODO", "lorem", or "coming soon". · verify: text grep.
- [ ] AC-A7 — `/contact` shows a form (name, email, message) returning 202; the message is stored, appears in admin flagged unread, and opening it clears the flag. · verify: submit, read admin list and unread count, open, re-read.
- [ ] AC-A8 — A crawl of every page returns zero internal 404s and zero internal 5xx. · verify: crawl `sitemap.xml` plus all same-origin `href`s.
- [ ] AC-A9 — `/stockists` says honestly there are no retail partners yet and lists no invented names; `/stores` says the brand operates online-only. · verify: text grep; assert no fabricated names.
- [ ] AC-A10 — All editorial and legal copy is repo-versioned and owner-revisable; no page fetches body copy from a third-party CMS. · verify: inspect sources.

### B. Catalogue, sale pricing & stock

- [ ] AC-B1 — Seed catalogue has exactly 24 published products across all six categories, each with >= 1 variant, built by reusing the 12 photographs across distinct colourways with realistic copy. Every image URL returns 200 with a non-zero-size image. · verify: `GET` the list; assert count, coverage, and each image.
- [ ] AC-B2 — Every product has >= 1 variant with `stock` >= 0; stock can never be negative. · verify: DB constraint; setting stock to -1 returns 400/422 and stays 0.
- [ ] AC-B3 — A product created in admin appears at `/shop` and `/product/<slug>` on the next request with no rebuild. · verify: create, GET both.
- [ ] AC-B4 — Admin can create, edit price, edit per-size stock, archive, and delete. Archived products are gone from `/shop` and 404 on detail but visible in admin labelled "Archived". · verify: archive one; check store and admin.
- [ ] AC-B5 — Hard delete of a product referenced by an order item returns 409; delete of an unreferenced product returns 204. · verify: two attempts.
- [ ] AC-B6 — Editing a product's price does not change the unit price or total of existing orders. · verify: order, edit, re-read.
- [ ] AC-B7 — A variant with stock 0 renders sold out with add-to-cart disabled; stock 1–3 shows "Only N left". · verify: browser check.
- [ ] AC-B8 — With `sale_price_cents` set and `sale_ends_at` in the future, the effective price is the sale price on card, PDP, cart, and checkout; the card and PDP show the original struck through plus a sale badge. · verify: compare rendered price, strikethrough, badge, and checkout line.
- [ ] AC-B9 — Once `sale_ends_at` passes, the effective price reverts to `price_cents`, the strikethrough and badge disappear, and checkout charges the regular price. · verify: past `sale_ends_at`.
- [ ] AC-B10 — A sale price <= 0 or `>= price_cents` returns 400/422 and does not persist. · verify: two admin attempts.
- [ ] AC-B11 — Orders snapshot the effective unit price at purchase, so later sale or price changes do not alter order totals, and dashboard revenue uses actual charged amounts. · verify: order during a sale, end it, compare.

### C. Search & filters

- [ ] AC-C1 — `/shop?q=<term>` returns server-rendered matches across name, category, colour, and summary; the header search box submits here. · verify: one term per field; assert expected products.
- [ ] AC-C2 — The search URL is shareable: a cold, unauthenticated `GET` renders the same results. · verify: reuse the URL in a fresh client.
- [ ] AC-C3 — No matches renders an empty state naming the query and stating there are no matches. · verify: nonsense term; assert message.
- [ ] AC-C4 — Size and price-range filters exist alongside category, are URL-driven, and combine with `q` and `sort`. · verify: apply all together; assert URL and result set.
- [ ] AC-C5 — An invalid filter value is ignored, not a 500. · verify: `GET /shop?size=ZZZ&min_price=abc` returns 200.

### D. Cart & checkout

- [ ] AC-D1 — Cards show price as an overlay on the image; "Add to cart" appears on hover and keyboard focus and is always visible below 768 px. · verify: DOM/CSS check plus Playwright hover and `Tab`.
- [ ] AC-D2 — Quick add works for one-variant products; multi-variant cards require a size and cannot add without one. · verify: click both types.
- [ ] AC-D3 — Given stock 3, requesting qty 4 returns 409 and stock stays 3. · verify: `POST` checkout with qty 4.
- [ ] AC-D4 — Given stock 3, two concurrent checkouts for qty 3 give exactly one success and one 409; final stock 0, never negative. · verify: parallel requests.
- [ ] AC-D5 — Order creation and stock decrement are one transaction: if any line fails, no stock is decremented for any line. · verify: mixed cart.
- [ ] AC-D6 — Shipping is 0 at subtotal >= 20000 and 1500 otherwise; total = subtotal + shipping − discount, all integers. 19999 → 21499; 20000 → 20000 before discount. · verify: boundary requests.
- [ ] AC-D7 — No monetary value is stored or returned with decimals; currency is `USD`; orders have no tax field and no tax line at checkout or in admin. · verify: schema check plus responses.
- [ ] AC-D8 — A visitor with no account or session cookie completes checkout; the order has `user_id` NULL and stores the entered email. · verify: fresh browser; inspect the row.
- [ ] AC-D9 — With Stripe keys absent, demo mode completes without charging, creates a `pending_payment` order excluded from revenue, and sends no email; with keys present the same flow opens Stripe Checkout. · verify: both configurations.
- [ ] AC-D12 — Checkout accepts an optional customer name, stores it on the order, and a guest checkout with no name still succeeds; the stored name is unchanged by later profile edits. · verify: checkout with a name, without one, then edit the profile and re-read the order.
- [ ] AC-D10 — The success page is display-only: loading it for an unpaid order leaves `pending_payment` and changes no stock. · verify: fetch, then read in admin.
- [ ] AC-D11 — Checkout for a product or size removed after the bag was filled returns 409 naming the item and creates no order. · verify: fill bag, archive, checkout.

### E. Discount codes & loyalty

- [ ] AC-E1 — Admin can create, edit, deactivate, and delete codes with percent or fixed value, optional expiry, optional minimum spend, and usage limit. · verify: CRUD pass per field.
- [ ] AC-E2 — A valid code reduces the charged total by the server-computed amount; the browser never supplies it, and a tampered payload is ignored. · verify: spoof an amount; assert the server total wins.
- [ ] AC-E3 — A percent code computes `floor(subtotal × pct / 100)`; a fixed code subtracts integer cents; the discount never exceeds the subtotal. · verify: boundary cases including fixed > subtotal.
- [ ] AC-E4 — Rules are enforced server-side with 409/422 and a reason: expired, below minimum, inactive, and usage limit reached all fail; one code per order. · verify: one request per rule.
- [ ] AC-E5 — Usage accounting is atomic: with a limit of 1, two concurrent redemptions give one success and one 409, and the recorded count is 1. · verify: parallel requests.
- [ ] AC-E6 — Redemption records the code and the order; admin shows the code on order detail. · verify: read the redemption row and order detail.
- [ ] AC-E7 — Stripe promotion codes remain supported as an alternative, and a Stripe-discounted order shows the Stripe-adjusted amount. · verify: Stripe test path.
- [ ] AC-E8 — A logged-in customer with points can redeem at checkout, converting points to cents at the configured rate with a configured minimum; the discount is computed server-side. · verify: compare total to a hand-computed integer.
- [ ] AC-E9 — Redeeming above the balance or below the minimum returns 422 and changes nothing. · verify: two requests.
- [ ] AC-E10 — Points are earned at the configured rate per dollar on a paid order and recorded in the ledger; cancelling or refunding reverses the earning entry. · verify: pay, read ledger, cancel, re-read.
- [ ] AC-E11 — A balance can never go negative: a redemption that would make it negative is rejected. · verify: DB constraint plus one request.

### F. Orders admin, stock/refund policy & shipping

- [ ] AC-F1 — Order list shows id, date, email, item count, total, payment status, and order status, newest first, with a status filter. · verify: DOM check.
- [ ] AC-F2 — These succeed: `pending_payment → cancelled`, `paid → approved`, `paid → cancelled`, `approved → fulfilled`, `approved → cancelled`. These return 409 with current status: `paid → fulfilled`, `approved → paid`, `cancelled → approved`, `refunded → approved`. · verify: one call per transition.
- [ ] AC-F3 — Approving records `approved_at`, the acting admin id, and an audit entry, and sets `approved`. · verify: read order and audit.
- [ ] AC-F4 — Cancelling records `cancelled_at`, restocks each line exactly once, writes an audit entry, and blocks later approval; a second cancel returns 409 and does not double-restock. · verify: cancel, read stock, cancel, approve.
- [ ] AC-F5 — Cancelling a pending or paid unfulfilled order restocks; cancelling a fulfilled order returns 409. · verify: one of each.
- [ ] AC-F6 — A refund restocks automatically only if never fulfilled; after fulfilment, restock is a separate permission-checked endpoint on order detail that writes an audit entry. · verify: refund both cases; call twice; expect one audit entry and one restock.
- [ ] AC-F7 — Order detail shows snapshot line items, shipping address, Stripe reference, amount paid, and any discount or points applied. · verify: compare against DB.
- [ ] AC-F8 — Fulfilling records `fulfilled_at`; a second call returns 409. No carrier integration, tracking number, or lookup exists in the order or UI. · verify: two calls; grep for tracking fields.
- [ ] AC-F9 — Fulfilment sends a "your order is on its way" email with no tracking link. · verify: read the outbox row.

### G. Customer accounts

- [ ] AC-G1 — The seeded admin logs in and reaches admin; a wrong password returns 401. A visitor can sign up and log in as `customer`, and no storefront route redirects an unauthenticated visitor to login. · verify: login calls; unauthenticated `/shop` and checkout.
- [ ] AC-G2 — The stored `password_hash` starts with `$argon2id$`, differs from the password, and login still works. · verify: read the row.
- [ ] AC-G3 — Any admin read or mutation returns 401 unauthenticated, 403 for `customer`, and succeeds for `admin`; a direct API call behaves the same. · verify: curl per endpoint.
- [ ] AC-G4 — Cookies carry a `jose` JWT and are `HttpOnly`, `Secure` in production, `SameSite=Lax`; logout invalidates the session so the old cookie returns 401; a wrong-secret or expired token returns 401. · verify: inspect, log out, forge tokens.
- [ ] AC-G5 — Cross-origin state-changing requests without an allowed origin or CSRF token return 403. · verify: foreign `Origin`.
- [ ] AC-G6 — Ten failed logins for one email within 15 minutes return 429 on the eleventh; a success resets the counter. · verify: loop 11.
- [ ] AC-G7 — Duplicate registration returns 409; comparison is case-insensitive. · verify: `A@x.com`, then `a@x.com`.
- [ ] AC-G8 — The seeded admin exists after a documented bootstrap on a fresh database; no default password is committed. · verify: fresh DB, bootstrap via env.
- [ ] AC-G9 — `/account/orders` lists only the logged-in user's orders with status; guest orders placed while logged in are attached to that account; guest orders never appear for another user. · verify: two accounts, one guest order; cross-read is empty.
- [ ] AC-G10 — Wishlists: a logged-in user adds and removes a product, `/account/wishlist` lists them, the card and PDP heart reflects state, and an anonymous click prompts login instead of writing. · verify: anonymous then logged-in click.
- [ ] AC-G11 — Saved addresses: `/account/addresses` supports CRUD, max 5 per user, and a default preselected at checkout; a 6th create returns 422. · verify: CRUD pass plus over-limit.
- [ ] AC-G12 — `/account` shows the loyalty balance and ledger history (earn/spend/reverse) for the logged-in user only; no tiers exist. · verify: cross-read via API; inspect page.
- [ ] AC-G13 — `/account`, `/account/orders`, `/account/wishlist`, and `/account/addresses` require login: unauthenticated requests redirect to login or return 401. · verify: request each.

### H. Reviews, newsletter & moderation

- [ ] AC-H1 — Only a logged-in customer can submit a review; anonymous returns 401. One review per product per user; a second returns 409. · verify: two submissions.
- [ ] AC-H2 — A review accepts 1–5 stars plus text; 0 or 6 returns 422. · verify: boundary submissions.
- [ ] AC-H3 — New reviews start `pending` and are not public; admin can approve or reject. · verify: submit, check PDP absence, approve, re-check.
- [ ] AC-H4 — Only approved reviews are public; pending and rejected reviews never appear on the PDP or in the average. · verify: one of each state.
- [ ] AC-H5 — A review approved in admin appears on the PDP on the next request. · verify: approve, reload, assert text.
- [ ] AC-H6 — The PDP shows an average rating and count from approved reviews only, rounded consistently, with a zero state when none exist. · verify: fixture math.
- [ ] AC-H7 — The reviewer name renders as first name + last initial (e.g. "Anna K."); no surname or email is exposed. · verify: seed a full name; inspect DOM/API.
- [ ] AC-H10 — A review falls back to the customer name on the reviewer's order when their profile has none, and to "Verified buyer" when neither exists; a review is never blocked for a missing name and never renders an email address. · verify: three fixtures — profile name, order-only name, no name.
- [ ] AC-H8 — The footer newsletter form posts to the API and stores the email lowercased and unique; a duplicate returns 409 or an idempotent success without a second row; `confirmed_at` is nullable. · verify: submit twice; inspect rows.
- [ ] AC-H9 — Admin newsletter list shows the total count and exports a CSV with each subscriber exactly once. · verify: add three, export, parse.

### I. Email

- [ ] AC-I1 — With `RESEND_API_KEY` set in the API only, a paid order sends one confirmation through Resend. · verify: stub the provider; assert one call.
- [ ] AC-I2 — With no key in dev, emails go to a local outbox table/log with the same payload. · verify: run without a key; read the outbox.
- [ ] AC-I3 — A paid order sends exactly one confirmation even if the webhook is replayed; sent timestamps make the send idempotent. · verify: replay the signed event; count rows and calls.
- [ ] AC-I4 — Fulfilment sends exactly one shipment notice, idempotent on replay. · verify: replay the fulfilment call.
- [ ] AC-I5 — Email HTML escapes all customer data: a name or address containing `<script>` or `&` renders escaped, not as markup. · verify: seed hostile input; inspect outbox HTML.
- [ ] AC-I6 — Demo-mode orders send no email. · verify: demo checkout; assert an empty outbox for that order.
- [ ] AC-I7 — `RESEND_API_KEY` never reaches the browser bundle or storefront env. · verify: grep the built client output and public env.
- [ ] AC-I8 — The email greeting uses `orders.customer_name` and falls back to a neutral "Hello," when no name was given; the recipient's email address never appears in the email body. · verify: order with a name, order without one, inspect both outbox rows.

### J. Dashboard & payments

- [ ] AC-J1 — Dashboard shows revenue today/this month/this year, total revenue, total orders, units sold, units in stock, low-stock count, and out-of-stock count. · verify: seeded fixtures; compare each number.
- [ ] AC-J2 — Revenue includes only `paid`, `approved`, `fulfilled` orders, equals the sum of their integer `total_cents` after discounts and points, and subtracts refunds; `pending_payment` and `cancelled` contribute zero. · verify: one order per state.
- [ ] AC-J3 — Day/month/year boundaries use `Europe/Oslo`. · verify: 23:30 UTC on a month's last day counts in the next month in Oslo.
- [ ] AC-J4 — Low stock means stock > 0 and <= 3; out of stock means 0; counts match fixtures. · verify: set threshold 2 and recompute.
- [ ] AC-J5 — Each order's payment state (pending, paid, refunded) is visible with the Stripe reference and amount. · verify: order detail per state.
- [ ] AC-J6 — A `checkout.session.completed` webhook sets a pending order `paid`, stores the reference, and adds revenue exactly once; a duplicate changes nothing. A signed test payload exercises this without live keys. · verify: same event twice.
- [ ] AC-J7 — An invalid signature returns 400 and changes nothing. · verify: wrong header.
- [ ] AC-J8 — A `charge.refunded` event sets `refunded`, records the amount, reduces revenue, and follows AC-F6. · verify: send event; read order.
- [ ] AC-J9 — An unpaid order past its 30-minute reservation is cancelled and restocked by an idempotent sweep that runs on order reads and via a Vercel Cron entry; a second run does not double-restock. · verify: 0-minute window, two reads.
- [ ] AC-J10 — The webhook is the only path to `paid`: with webhooks disabled, checkout leaves `pending_payment` and out of revenue. · verify: skip the webhook.
- [ ] AC-J11 — No tax is calculated, stored, displayed, or remitted: total = subtotal + shipping − discount, admin shows no tax line, and the dashboard has no tax figure. · verify: schema, order response, dashboard payload.

### K. Backend API & data

- [ ] AC-K1 — A health endpoint returns 200 with database connectivity, or 503 when the database is unreachable. · verify: bad URL.
- [ ] AC-K2 — Storefront and checkout read catalogue and order data from the API; no product data comes from the static module at runtime. · verify: stop the API; `/shop` shows a controlled error or empty state, not 12 static products.
- [ ] AC-K3 — Every API error is JSON with a stable `code` and readable `message`, leaking no stack trace, SQL, or secret. · verify: drive 400/401/403/404/409/422/500.
- [ ] AC-K4 — Every admin mutation writes an append-only audit entry (actor, action, entity type, entity id, timestamp); entries cannot be updated or deleted via the API. · verify: mutate, read, attempt update/delete (404/405).
- [ ] AC-K5 — Order line items are immutable snapshots of product name, size, and unit price; totals are immutable after payment. · verify: rename, reprice, re-read.
- [ ] AC-K6 — Migrations apply via a documented command, are safe to run twice, and run identically on PGlite and Neon. · verify: run twice on PGlite.
- [ ] AC-K7 — The API uses the Neon HTTP driver and Upstash REST client with no long-lived TCP socket, so a cold invocation serves one request without pool config. · verify: fresh process, one request.

### L. Caching, rate limiting & SEO

- [ ] AC-L1 — With `REDIS_URL` set, sessions survive an API restart. · verify: restart.
- [ ] AC-L2 — With `REDIS_URL` unset, the service starts, logs the in-memory fallback, and login, sessions, caching, and rate limiting work in one process. · verify: start without Redis.
- [ ] AC-L3 — The public product list is cached (a repeat request runs no DB query), and any product mutation invalidates it. · verify: query counter; mutate.
- [ ] AC-L4 — Rate limits are per client IP: 20 checkout attempts per minute return 429 on the 21st, shared across instances with Redis; a dead Redis falls back to in-memory with a warning and no 500. · verify: burst; dead URL.
- [ ] AC-L5 — Every public page returns 200 with exactly one `<h1>`, a unique `<title>`, and a meta description. · verify: HTML assertions per URL.
- [ ] AC-L6 — `sitemap.xml` includes every public content page, published product, published journal entry, and review-bearing PDP, and excludes `/admin`, `/account`, and `/checkout`. · verify: parse and diff.
- [ ] AC-L7 — `robots.txt` disallows `/admin`, `/account`, and `/checkout`; those responses carry `noindex`. · verify: fetch robots and a header/meta.
- [ ] AC-L8 — Product pages emit valid `Product` JSON-LD whose price equals the effective displayed USD price. · verify: parse during a sale.
- [ ] AC-L9 — All images have non-empty `alt`; no page produces a console error or hydration warning. · verify: automated console capture.
- [ ] AC-L10 — A warm cached `GET` of the product list is under 300 ms p95 over 20 sequential local requests. · verify: timed loop.

### M. Monorepo, deployability & quality gates

- [ ] AC-M1 — A clean checkout runs storefront and API locally using only documented commands and env vars; the README lists every variable and its source. · verify: fresh clone, follow README.
- [ ] AC-M2 — A pnpm monorepo with `apps/web`, `apps/api`, `packages/db`, and `packages/shared`; a root `pnpm install` links them, both apps import money helpers and types from `packages/shared`, and no package duplicates money logic. · verify: manifests; grep.
- [ ] AC-M3 — `pnpm build` completes for both apps; a production build serves `/`, `/shop`, `/product/<slug>`, and all content pages. · verify: build, then request.
- [ ] AC-M4 — Tests run in-process against PGlite with no network and no Neon: `DATABASE_URL`/`NEON_*` are not required, no test opens a socket to Postgres or Redis, and the suite fails clearly if PGlite is unavailable. · verify: network disabled, Neon vars unset.
- [ ] AC-M5 — With `REDIS_URL` unset, tests and dev run with no call to Upstash. · verify: network blocker.
- [ ] AC-M6 — The API deploys as a Vercel Function: zero-config detection of the exported app serves health with 200 at the deployed URL, and the webhook is reachable at a stable public path. · verify: preview deploy.
- [ ] AC-M7 — No secret is committed: no Stripe live key, `RESEND_API_KEY`, DB credential, session secret, or admin password. · verify: secret scan plus `git log -p`.
- [ ] AC-M8 — Typecheck and lint pass with zero errors; tests exit 0. · verify: `pnpm typecheck && pnpm lint && pnpm test`.
- [ ] AC-M9 — Every task is one normal human commit with a plain-English message and no AI attribution: no `Co-authored-by`, `Generated with`, `Claude`, or agent trailers. · verify: `git log --format=full`.

## Data model sketch

Entity level only; the architect chooses columns, indexes, and names.

- **users** — id, email (unique, lowercased), password_hash (argon2id), role (`customer`|`admin`), first_name (nullable), last_name (nullable), created_at, disabled_at. Role is one of two; hash never plaintext; an admin exists after bootstrap; accounts optional for customers. Signup collects first and last name but both are optional, so an email-and-password-only signup still works. Profile names are editable in `/account` and are never copied back onto past orders.
- **products** — id, slug (unique, stable), name, description, category, colour, image, alt, price_cents (>= 0), sale_price_cents (nullable), sale_ends_at (nullable), status (`draft`|`published`|`archived`), timestamps. Only `published` is public; archived keeps its id and order refs; slug never reused; sale price > 0 and < price.
- **product_variants** — id, product_id, size, sku (unique), stock (>= 0). Every published product has >= 1 variant; `(product_id, size)` unique.
- **orders** — id, order_number (unique), user_id (nullable; NULL for guests), email,
  customer_name (nullable — the name given for this order, snapshotted at checkout for guests and logged-in users alike; source of truth for the email greeting and shipping label, so later profile edits never rewrite an order), shipping_address_id, status (`pending_payment`|`paid`|`approved`|`fulfilled`|`cancelled`|`refunded`), subtotal_cents, shipping_cents, discount_cents, points_discount_cents, total_cents, currency (`USD`), stripe_session_id, stripe_payment_intent_id, refunded_cents, reservation_expires_at, paid_at, approved_at, fulfilled_at, cancelled_at, refunded_at, timestamps. total = subtotal + shipping − discount − points, integers; no tax and no tracking field; timestamps set only on entering their state; `cancelled`/`refunded` has no `approved_at`.
- **order_items** — id, order_id, product_id, variant_id, product_name, size, unit_price_cents (effective at purchase), quantity, line_total_cents. Snapshots immutable; line_total = unit_price × quantity; quantity >= 1; `(order_id, variant_id)` unique.
- **addresses** — id, user_id (nullable), order_id, name, line1, line2, city, region, postal_code, country, phone, is_default. Max 5 per user; one default per user; an order's shipping snapshot is immutable after payment.
- **discount_codes** — id, code (unique, case-insensitive), kind (`percent`|`fixed`), value, min_subtotal_cents (nullable), expires_at (nullable), usage_limit (nullable), usage_count (>= 0), active. `usage_count < usage_limit` when set.
- **discount_redemptions** — id, code_id, order_id (unique), amount_cents. One code per order; amount never exceeds subtotal; count increments atomically with insert.
- **loyalty_ledger** — id, user_id, order_id (nullable), kind (`earn`|`spend`|`reverse`), points (nonzero), created_at. Entries immutable; summed balance never < 0.
- **wishlist_items** — id, user_id, product_id, created_at. Unique `(user_id, product_id)`.
- **reviews** — id, user_id, product_id, rating (1–5), body, status (`pending`|`approved`|`rejected`), created_at, moderated_at. Unique `(user_id, product_id)`; only `approved` is public; display name is first name + last initial, falling back to the order/customer name, and finally to "Verified buyer"; an email address is never exposed as a name.
- **newsletter_subscribers** — id, email (unique, lowercased), confirmed_at (nullable), created_at.
- **email_outbox** — id, order_id, kind (`confirmation`|`shipment`), to_email, subject, html, provider_id (nullable), sent_at (nullable), created_at. Unique `(order_id, kind)` so a replay cannot duplicate a send.
- **audit_log** — id, actor_user_id, action, entity_type, entity_id, metadata, created_at. Append-only; no API path updates or deletes.
- **contact_messages** — id, name, email, message, created_at, read_at. Admin-readable; `read_at` NULL means unread.

Initial migrations seed 24 products, >= 1 variant each, and one admin from env-supplied credentials.

## Out of scope

- Tax/VAT: no calculation, breakdown, storage, display, or remittance in v1. Listed prices are the charged amounts. Known launch limitation, flagged for legal review.
- Carrier APIs, label buying, tracking numbers, and tracking lookups.
- Multi-currency, localized pricing, or non-USD checkout.
- Marketplace/multi-vendor selling; one brand, one operator.
- A native mobile app; responsive web only.
- A CMS for editorial pages: journal, materials, care, and legal copy are repo-versioned in v1.
- Loyalty tiers, referrals, or points expiry.
- Physical returns automation: no return labels or RMA workflow. Returns are a policy page plus manual handling; refunds follow AC-F6.
- Multi-language content.
- Real image uploads to object storage; products reference existing image paths.
- A contact-form email provider: contact messages are database-only and read in admin.

## Constraints & assumptions

- Integer cents, USD only; formatting only at render time. Shipping is 0 at subtotal >= 20000, else 1500. No tax is computed or remitted (known launch limitation).
- Confirmed architecture: `apps/api` is Express 5 deployed as a Vercel Function, detected zero-config from an exported app. Neon HTTP driver; Upstash REST client. No long-lived sockets or pooled TCP clients.
- Confirmed layout: pnpm workspace monorepo — `apps/web` (Next.js 16 storefront + admin), `apps/api` (Express 5), `packages/db` (Drizzle schema/migrations/repos), `packages/shared` (money + types).
- Confirmed payments: the API creates the Checkout Session; a signed Stripe webhook is the only source of truth for a paid order; the success page is display-only. Demo mode is the default when keys are absent; live keys are an owner prerequisite for real orders.
- Confirmed commerce: guest checkout with optional accounts; guest orders have `user_id` NULL and attach only when placed while logged in.
- Confirmed testing: tests run against PGlite in-process; no live Neon and no network. Redis must have an in-memory fallback for dev and tests.
- Confirmed auth: full accounts with roles `customer`/`admin`, argon2 hashing, `jose` JWT in an `HttpOnly` cookie, server-side checks on every request.
- Confirmed operations: unpaid-order expiry is 30 minutes via an idempotent lazy sweep plus a Vercel Cron entry. Dashboard boundaries use `Europe/Oslo`; low-stock threshold 3.
- Confirmed email: Resend from the API only; `RESEND_API_KEY` never reaches the browser; a local outbox stands in when no key is set.
- Confirmed process: every task is one normal human commit with plain-English comments and no AI attribution.
- Authorization is server-side; UI hiding is never the control. Order transitions are enforced in one place and audited. Stock changes are transactional and can never go negative. Order snapshots are immutable.
- Existing URLs (`/`, `/shop`, `/product/<slug>`) must keep working to preserve SEO.
- Target: the owner can run a full day of operations — add a product, set a sale, create a code, moderate a review, read the newsletter list, see an order, approve, fulfil, cancel, and read revenue — without touching the database or Stripe dashboard directly.

## Resolved decisions

All intake questions are closed; recorded here so design does not reopen them.

1. **Tax/VAT out of scope.** No calculation, breakdown, storage, display, or remittance. Listed prices are the charged amounts.
2. **Accounts optional, guest-first.** Anyone can buy without logging in; `customer` signup/login works but is never required. Guest orders have `user_id` NULL.
3. **Catalogue of 24 products.** The 12 photos are reused across colourways and details with realistic copy; no placeholder or broken images.
4. **Contact form is database-backed** and read in admin with an unread indicator. No email provider for contact messages.
5. **Expiry is 30 minutes** via an idempotent lazy sweep on order reads plus a Vercel Cron entry.
6. **Metrics:** `Europe/Oslo` for day/month/year boundaries; low-stock threshold 3.
7. **Stores/stockists are online-only.** `/stockists` says there are no partners yet; `/stores` says online-only. No invented partners.
8. **Copy is repo-authored** and owner-revisable. Legal pages show a last-updated date and a template-pending-legal-review notice.
9. **Stripe demo mode is the default** when keys are absent. Live keys are an owner prerequisite; the webhook path is tested with a signed test payload.
10. **No placeholder links.** A genuine `mailto:` to the contact email is allowed; `mailto:` and `/shop` never substitute for a content page.
11. **Tracking is skipped.** No carrier integration, tracking numbers, or lookups; `tracking_ref` is not in the data model. The shipment email is a plain "on its way" notice on fulfilment.
12. **Stock/refund policy.** Cancelling a pending or paid unfulfilled order restocks it. A refund restocks automatically only if never fulfilled; after fulfilment, restock is a manual, permission-checked endpoint with an audit entry.
13. **Transactional email** is Resend from the API, with a local outbox fallback and idempotent sends. The contact form stays database-only.

Remaining open questions: **None.** New questions become spec amendments, not silent assumptions.

## Risks

- **No tax/VAT in v1.** Accepted limitation; the owner may carry a compliance obligation for Norwegian and international sales. Flag before taking real money.
- **Express on Vercel.** Functions are stateless; Neon HTTP + Upstash REST remove the socket problem, but cold starts add latency and the in-memory fallback is per-instance, so sessions and rate limits are not shared.
- **Neon HTTP semantics.** HTTP queries cannot hold a transaction across requests; the checkout transaction and the loyalty/discount writes must be one batch or a database function.
- **Stock races.** Concurrent checkouts are the highest-risk area; a single transactional decrement plus the concurrency test is required. Read-then-write fails AC-D4.
- **Discount/points races.** A limited code and a points balance are both contended counters; AC-E5 and AC-E11 must be enforced atomically in the same server path.
- **Stripe webhook retries and ordering.** Duplicate or out-of-order events can double-count revenue or regress status; needs event-id idempotency and monotonic transitions. The outbox unique key guards email (AC-I3).
- **Payment truth.** Treating the success page as confirmation would let unpaid orders be approved and earn points; the webhook is the only truth.
- **Loyalty accounting.** Points earn on `paid` and reverse on cancel/refund; a missed reversal silently inflates balances. Ledger entries must be immutable and balanced.
- **Lazy sweep limits.** Expiry runs only on order reads or cron; between runs unpaid orders hold stock. Mitigation: short-interval cron plus the read path.
- **PGlite vs Neon drift.** Green PGlite tests do not guarantee Neon parity (extensions, SQL edge cases, concurrency). Mitigation: migrations and one smoke flow on a Neon branch in preview.
- **Catalogue migration.** Moving off the static module can break SEO if slugs are not preserved exactly.
- **Reused photography.** 24 products on 12 images can look repetitive; copy and colourway variation must carry the difference until a real shoot.
- **Email deliverability.** Resend needs a verified sending domain; until then sends may fail or land in spam. The outbox keeps dev testable, not production email.
- **Cart drift.** The cart is client-side; stock, sale price, or code validity can change between add and checkout. Server-side validation is the mitigation.
- **Scope size.** This is now a very large feature. Recommended split: (1) site completion, auth, catalogue, stock, orders, dashboard, payments; (2) accounts, loyalty, codes, reviews, newsletter, email. Dependency order is auth → data/API → admin → checkout stock → dashboard → merchandising.

## Definition of done

A tester can run the documented setup with no Neon, Redis, or network access, log in as the seeded admin, create a product that appears on the storefront, approve a review so it appears on the PDP, create a discount code and confirm it reduces the charged total by the server-computed amount, complete a stock-limited guest checkout whose `paid` status comes only from a signed Stripe webhook, confirm exactly one confirmation email is sent even when the webhook is replayed, approve and fulfil the order, see its revenue in the dashboard, cancel a second order and observe stock restored and points earned then reversed, and crawl every public page with zero 404s and no `mailto:`/`/shop` placeholder links — with `pnpm typecheck`, `pnpm lint`, and `pnpm test` all exiting 0.
