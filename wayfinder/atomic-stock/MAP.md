# Map: atomic stock reservation under the Neon HTTP driver

**Updated:** 2026-12-08   **Status:** clear

## Destination

Decide, and prove, the one mechanism by which order creation, per-variant stock
reservation, discount-code usage increments and loyalty debits stay atomic on Neon
Postgres behind `@neondatabase/serverless` + `drizzle-orm/neon-http`, and verify the
same code path behaves identically under PGlite so the test suite is meaningful.

Done test: every spec criterion that depends on atomicity (AC-D3, AC-D4, AC-D5, AC-E5,
AC-E11) has an executable test that fails if the mechanism is replaced with a
read-then-write or a multi-CTE statement, and the four properties below are proven by a
runnable script.

## Notes

- Vocabulary: **guard** = a conditional `UPDATE ... WHERE stock >= n` whose affected-row
  count decides success. **Function** = a single `plpgsql` routine invoked in one round
  trip. **Header-before-lines** = insert the `orders` row before its `order_items`
  because of the foreign key.
- Read `node_modules/next/dist/docs/` for the web app; the database rules live in
  `AGENTS.md` (money in cents, stock per variant, no negative stock).
- Facts established from installed source, not memory:
  - `drizzle-orm/neon-http/session.js:151` — `db.transaction()` throws
    `"No transactions support in neon-http driver"`.
  - `session.js:131` — `db.batch()` delegates to Neon's
    `client.transaction(...)`, which is a non-interactive multi-statement transaction.
  - `@neondatabase/serverless` supports `sql.transaction()` / `sql.transaction(fn,
    options)` with isolation and read-only/deferrable options.
  - PGlite runs one embedded connection; concurrent JS calls serialize, so **PGlite
    cannot demonstrate a row-lock race**. Concurrency safety must rest on Postgres
    `READ COMMITTED` row-lock semantics plus a Neon branch test.
- PostgreSQL docs, `transaction-iso.html` (READ COMMITTED): a second `UPDATE` waits for
  the first to commit, then **re-evaluates the `WHERE` clause against the updated row**
  and skips the row if it no longer matches. This is why a guarded update cannot
  oversell.

## Decisions so far

- T-001 · A single PL/pgSQL function is the atomic unit; interactive transactions are
  unavailable on neon-http. → [ticket](tickets/T-001-atomic-unit.md)
- T-002 · The guarded `UPDATE ... WHERE stock >= n` plus `get diagnostics row_count`
  is the only acceptable decrement; a multi-CTE statement is proven to leak stock.
  → [ticket](tickets/T-002-guard-vs-cte.md)
- T-003 · All monetary and counter side effects for one checkout happen inside the same
  function, so a late failure rolls back earlier lines. → [ticket](tickets/T-003-one-round-trip.md)
- T-004 · Concurrency is argued from READ COMMITTED semantics, not from PGlite; one
  Neon-branch smoke test is required in CI/preview. → [ticket](tickets/T-004-concurrency-proof.md)
- T-005 · Idempotency comes from the database (`unique` on `orders.stripe_session_id`,
  `unique(order_id, kind)` on the outbox), not from application memory.
  → [ticket](tickets/T-005-idempotency.md)

## Frontier (open and unblocked, ready to work now)

- none

## Blocked

- none

## Fog (known unknowns, not yet ticketed)

- Whether Neon's `sql.transaction()` (the pooled non-interactive form) behaves
  identically to the function call under load. Both are one round trip; the function is
  chosen because it is identical in PGlite. Revisit only if profiling shows the function
  is hot.
- PGlite is PostgreSQL 19.0 wasm; Neon currently runs a 16/17 branch. `plpgsql`,
  `jsonb_to_recordset`, `get diagnostics` and `raise ... using errcode` are all stable
  across those versions, so no action is needed now.

## Out of scope

- Multi-currency, tax, shipping carriers, and the rest of the product spec. This map
  answers only the atomicity question.
- Choosing the ORM call style for ordinary reads.

## Risks & kill criteria

- Risk: someone later "simplifies" the function back into a CTE. Mitigation: the
  negative proof is a committed test, not a comment.
- Risk: PGlite tests pass while Neon behaves differently. Mitigation: one smoke run
  against a Neon branch before launch; if unavailable, the release checklist must say the
  concurrency claim is unverified in production.
- Kill criterion: if Neon disables `plpgsql` on the chosen plan (it does not in the
  current offering), the design collapses to a single guarded statement per line plus
  `sql.transaction()`, and this map must be reopened.
