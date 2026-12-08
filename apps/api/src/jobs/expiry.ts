import { getDatabase } from "../db";
import { releaseOrder } from "@rime/db";

/**
 * Releases stock held by unpaid orders.
 *
 * Two callers use this: a Vercel cron job, and a lazy sweep on order reads. Both
 * are safe to run at the same time because `rime_release_order` only acts on an
 * order still in pending_payment, and only once.
 */

export async function sweepExpiredOrders(limit = 100): Promise<{ released: number }> {
  const db = await getDatabase();

  const expired = await db.execute(
    `select id from orders
      where status = 'pending_payment'
        and reservation_expires_at is not null
        and reservation_expires_at < now()
      order by reservation_expires_at asc
      limit $1`,
    [limit],
  );

  let released = 0;
  for (const row of expired) {
    if (await releaseOrder(db, String(row.id))) released += 1;
  }

  return { released };
}
