# T-001 · What is the atomic unit on neon-http?
**Type:** research   **Mode:** AFK
**Status:** closed   **Blocked by:** none
**Time box:** one session

## Question
Interactive transactions are unavailable on the Neon HTTP driver. What single construct
can perform several writes atomically in one round trip?

## Why it matters
Every stock and money decision depends on knowing what can and cannot be transactional.

## Done when
The available atomic constructs are established from source and documentation.

## Resolution
**Decision:** A single PL/pgSQL function invoked with `select f($1::jsonb)` is the atomic
unit. One call is one round trip and therefore one implicit transaction.
**Reasoning:** `drizzle-orm/neon-http/session.js:151` throws on `db.transaction()`. The
alternatives are `db.batch()` / `sql.transaction()`, which are also single round trips
but are not available in PGlite, so they would make the test suite unable to exercise the
real path. A function works identically on Neon and in PGlite.
**Confidence:** high. Verified by running the function against PGlite and observing
all-or-nothing behaviour.
**Assets:** `../assets/prove-atomicity.cjs`
