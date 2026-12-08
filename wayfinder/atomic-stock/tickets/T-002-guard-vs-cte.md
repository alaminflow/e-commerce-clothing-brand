# T-002 · Guarded UPDATE vs multi-CTE statement
**Type:** prototype   **Mode:** AFK
**Status:** closed   **Blocked by:** T-001
**Time box:** one session

## Question
Can the whole reservation be expressed as one multi-CTE SQL statement, and if so is it
safe when a later line fails?

## Why it matters
The CTE form is shorter and looks transactional. If it leaks, the plan must forbid it.

## Done when
Both forms are run against a failing cart and stock is compared.

## Resolution
**Decision:** The multi-CTE form is forbidden. Each line must be a guarded
`UPDATE ... WHERE stock >= n` followed by `get diagnostics row_count` and a
`raise ... using errcode = 'RIME1'` when the count is zero.
**Reasoning:** Proven leak. A cart of 2×"a" and 5×"b" against stock a=3, b=1 leaves
**a=1 with no order and no order_items row**. Each CTE is its own snapshot, so the
`updated` CTE commits its decrement while `created` inserts nothing.
**Confidence:** high. Reproduced; output is in the asset.
**Assets:** `../assets/prove-cte-trap.cjs`
