# T-005 · How are retries made idempotent?
**Type:** research   **Mode:** AFK
**Status:** closed   **Blocked by:** T-001
**Time box:** one session

## Question
Stripe retries webhooks. How are duplicate deliveries prevented from double-booking stock
or double-sending email?

## Why it matters
Replays are the common production failure. In-memory flags do not survive a cold start.

## Done when
Duplicate attempts are rejected by the database itself.

## Resolution
**Decision:** Enforce at the schema: `orders.stripe_session_id` is `unique`, so a second
reservation for the same session fails and rolls back its stock change; `email_outbox`
has `unique (order_id, kind)`, so a replay cannot insert a second send.
**Reasoning:** Proven for the order case: a duplicate session id is rejected and the
stock decrement it attempted is rolled back to its previous value. Database constraints
are shared across every serverless instance, unlike an application-level set.
**Confidence:** high.
**Assets:** `../assets/prove-atomicity.cjs`
