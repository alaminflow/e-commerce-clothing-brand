# T-003 · All checkout side effects in one call
**Type:** prototype   **Mode:** AFK
**Status:** closed   **Blocked by:** T-002
**Time box:** one session

## Question
Which writes must share the single atomic call, and what order must they run in?

## Why it matters
A failure after stock was decremented must not strand inventory.

## Done when
A deliberately failing line rolls back every earlier write, proven by querying afterwards.

## Resolution
**Decision:** One function performs, in order: insert `orders` header → for each line,
guarded stock decrement → insert `order_items` → conditional discount usage increment →
loyalty debit. Any guard or constraint failure aborts everything.
**Reasoning:** Proven. A cart whose second line fails leaves **both** variants at their
original stock and creates **zero** order rows and **zero** order_item rows. The header
must be inserted before the items because `order_items.order_id` is a foreign key; the
first attempt failed with `order_items_order_id_fkey` when the order was inserted last,
which is exactly the ordering mistake this ticket exists to prevent.
**Confidence:** high.
**Assets:** `../assets/prove-atomicity.cjs`
