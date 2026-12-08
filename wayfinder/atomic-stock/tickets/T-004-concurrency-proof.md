# T-004 · How do we prove we cannot oversell under concurrency?
**Type:** research   **Mode:** AFK
**Status:** closed   **Blocked by:** T-002
**Time box:** one session

## Question
PGlite cannot run two transactions concurrently. How is the no-oversell claim justified?

## Why it matters
AC-D4 requires that two simultaneous checkouts for the last unit yield exactly one success.

## Done when
The claim rests on a citable mechanism, and a Neon-based test is specified.

## Resolution
**Decision:** The claim rests on PostgreSQL `READ COMMITTED` row-lock semantics: the
second `UPDATE` waits, then **re-evaluates its `WHERE` clause against the updated row**
and skips it if `stock >= n` no longer holds, so its `row_count` is 0 and the function
raises. One Neon-branch integration test is required before launch.
**Reasoning:** Quoted from the official isolation documentation. PGlite was measured to be
a single embedded connection (two parallel inserts serialize), so it can verify logic but
not locking. The spec's AC-D4 test must therefore be run against a Neon branch, or the
release checklist must record that the concurrency claim is unverified in production.
**Confidence:** high for the mechanism, medium for "unverified until run on Neon".
**New tickets spawned:** none. Added to the release checklist.
