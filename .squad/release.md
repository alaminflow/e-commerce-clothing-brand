# Release checklist — Rime

## Before the first deploy

- [ ] **Neon project created.** Copy the pooled connection string into
      `DATABASE_URL` in the Vercel project settings. Migrations are not run
      automatically; run `pnpm db:migrate` once against the production branch.
- [ ] **`SESSION_SECRET`** set to at least 32 random characters, generated
      fresh for production. Changing it signs everyone out.
- [ ] **Admin account seeded** with `ADMIN_EMAIL` and a password of 12 or more
      characters. The seed refuses shorter passwords and never commits a
      default.
- [ ] **Upstash Redis** created and `UPSTASH_REDIS_REST_URL` /
      `UPSTASH_REDIS_REST_TOKEN` set. Without them the app falls back to a
      per-instance memory cache, which means rate limits and sessions do not
      share state between serverless instances.
- [ ] **Stripe** live keys and a webhook endpoint pointing at
      `https://<domain>/webhooks/stripe`, subscribed to
      `checkout.session.completed`, `charge.refunded` and `refund.created`.
      Copy the signing secret into `STRIPE_WEBHOOK_SECRET`.
- [ ] **Resend** domain verified, `RESEND_API_KEY` and `RESEND_FROM` set.
      Send one test order and confirm the email arrives.
- [ ] **`CRON_SECRET`** set. The Vercel cron entry in `vercel.json` calls
      `/jobs/sweep` every minute; without the secret in production the endpoint
      returns 503.
- [ ] **`WEB_ORIGIN`** set to the production origin. CSRF and CORS both read
      it, and a wrong value blocks sign-in and checkout.

## The concurrency claim

- [ ] Run the checkout concurrency test against a Neon branch. PGlite is a
      single connection and cannot demonstrate a row lock, so the no-oversell
      guarantee rests on Postgres `READ COMMITTED` semantics until this runs.
      **If it is skipped, say so in the release notes.** Do not describe the
      stock reservation as verified in production without it.

## Content

- [ ] Legal pages (privacy, terms) reviewed by a lawyer. They are marked as
      templates in the UI.
- [ ] Journal entries, materials, care and FAQ copy proofread.
- [ ] Product photography and copy confirmed for all 24 products. The launch
      catalogue reuses twelve photographs across two colourways each.
- [ ] Tax decision recorded. VAT is explicitly out of scope in v1; selling from
      Norway still creates a VAT obligation outside this codebase.

## Smoke test after deploy

1. Load the home page and the shop; confirm products appear.
2. Open a product, choose a size, add to bag; the drawer opens.
3. Complete a real £/$1 test order with a Stripe test card.
4. Confirm: the order appears in admin as paid, exactly one confirmation email
   was sent, and stock decreased by one.
5. Approve and fulfil the order; confirm the shipment email.
6. Sign in as a customer; confirm the order appears in order history.

## Rollback

- Application: redeploy the previous Vercel deployment.
- Database: migrations are additive. To undo a release, redeploy the previous
  code; do not reverse a migration that has run against production data.
