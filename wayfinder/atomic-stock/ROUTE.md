# Route: atomic stock reservation on Neon HTTP

**Destination (restated):** one proven mechanism for atomic order creation, stock
reservation, discount usage and loyalty debits on `@neondatabase/serverless` +
`drizzle-orm/neon-http`, with a code path that PGlite can actually test.

## Decisions, grouped

**Atomicity**
- A single PL/pgSQL function `rime_checkout(payload jsonb)` is the atomic unit; called as
  one statement, so one round trip and one implicit transaction. (T-001)
- Every line is a guarded `UPDATE ... WHERE stock >= $n`; success is decided by
  `get diagnostics row_count`, never by a prior `SELECT`. A zero count raises
  `errcode 'RIME1'`. (T-002)
- The multi-CTE "one clever statement" form is forbidden, with a committed test that
  fails if it returns. It leaks stock. (T-002)

**Ordering**
- Insert the `orders` header first, then the guarded decrements, then `order_items`,
  then the discount increment, then the loyalty debit. A foreign key requires the
  header first. (T-003)

**Concurrency**
- Safety comes from PostgreSQL `READ COMMITTED` row locks and WHERE re-evaluation.
  PGlite cannot demonstrate it; one Neon-branch test must, or the release checklist
  records it as unverified. (T-004)

**Idempotency**
- `orders.stripe_session_id` unique and `email_outbox (order_id, kind)` unique. The
  database, not application memory, rejects replays. (T-005)

## Recommended order of work

1. **HITL** — Approve this route and the ADR it produces.
2. **AFK-ready** — Write the migration containing `rime_checkout` and the two unique
   constraints. `packages/db/migrations/0001_checkout_function.sql`.
3. **AFK-ready** — Write the PGlite-backed vitest suite porting the four proofs from
   `assets/prove-atomicity.cjs` into assertions tied to AC-D3/D4/D5, AC-E5, AC-E11.
   The suite must also assert the CTE form is not used (grep the migration).
4. **AFK-ready** — Wire the Express checkout handler to call the function once and map
   `RIME1` to HTTP 409 with the failing line named.
5. **AFK-ready** — Stripe webhook handler: flip to `paid` by `stripe_session_id`, insert
   the outbox row, never decrement stock a second time.
6. **HITL** — Run the concurrency test against a Neon branch and record the result in
   `.squad/reviews/`.

## Assumptions to verify early

- `plpgsql` is enabled on the Neon plan and branch. (It is in the current offering.)
- PGlite's PostgreSQL 19.0 accepts `get diagnostics`, `jsonb_to_recordset` and
  `raise ... using errcode`. Verified by running the proofs.
- `@neondatabase/serverless` version 1.2.2 exposes `sql.transaction` if the function
  approach ever needs replacing. Verified in its type declarations.

## Open risks and kill criteria

- A future refactor replaces the function with a CTE. Mitigated by a grep assertion in
  the test suite and the negative proof test.
- PGlite/Neon drift hides a real locking bug. Mitigated by the Neon-branch test; if it is
  skipped, the release notes must say so plainly.
- Kill criterion: if `plpgsql` becomes unavailable, reopen the map and fall back to one
  guarded statement per line inside `sql.transaction()`.

## Suggested first slice

Task 2, the migration. It is the smallest change that makes the rest possible, and the
proofs already specify its exact behaviour line by line.

## Pre-mortem (six months later, this failed — why?)

- The function was "tidied" into a CTE and `a` was decremented with no order, twenty
  times a day, until stock went negative in reports that disagreed with the warehouse.
  Guard: the grep test and the leak test both run in CI.
- PGlite passed but Neon serialized differently under load. Guard: the Neon-branch test
  runs before launch and its result is recorded, not assumed.
- Someone added a `SELECT ... FOR UPDATE` "for safety" before the guarded update and the
  whole thing deadlocked under retry storms. Guard: the ADR states the guard is the lock;
  no explicit row locks are needed or allowed.
- The header was inserted last by an over-eager contributor and every checkout with more
  than one line failed the foreign key. Guard: the multi-line rollback test.
