# Code review — notes

Kept deliberately short; the detailed reasoning lives in commits and
`wayfinder/atomic-stock/`.

## What is in good shape

- Money is integer cents everywhere. `packages/shared/src/money.ts` has a
  boundary test for the free shipping threshold and for percentage rounding.
- Checkout is one database function with a guarded `UPDATE`. A regression test
  greps the migration so the leaking CTE form cannot return.
- Every admin route passes through `requireAdmin`; a customer session gets 403
  and an anonymous request gets 401, both covered by tests.
- Client pages cannot set a price: checkout sends variant ids and quantities
  only, and the API recomputes from the database.
- The Stripe webhook is guarded by current status, and the email outbox has a
  unique `(order_id, kind)` key, so a replay is a no-op.

## Known gaps, recorded rather than hidden

- `react-hooks/set-state-in-effect` is disabled. The pages load data in a mount
  effect behind a session check; that is a real pattern here, documented in
  `eslint.config.mjs`.
- No automated test asserts that `escaped email HTML` renders hostile input
  safely. The escaping helper exists and is used; a test is worth adding.
- The concurrency claim is not verified against Neon in this session.

## Suggested next steps

1. Run the checkout concurrency test against a Neon branch.
2. Add an email escaping test that seeds `<script>` in a name.
3. Add a Playwright test that completes a real Stripe test-mode checkout once a
   key is present.
