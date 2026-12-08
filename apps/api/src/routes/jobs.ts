import { Router } from "express";
import { sweepExpiredOrders } from "../jobs/expiry";

/**
 * The cron endpoint. Vercel calls it on a schedule.
 *
 * It is protected by a shared secret in the Authorization header so the public
 * cannot trigger sweeps. The sweep itself is idempotent, so a duplicate call is
 * harmless.
 */

export const jobsRouter: Router = Router();

jobsRouter.post("/sweep", async (request, response) => {
  const expected = process.env.CRON_SECRET;
  // In development with no secret configured, allow the sweep so it is easy to
  // exercise. In production the secret must be present.
  if (expected) {
    const provided = request.headers.authorization;
    if (provided !== `Bearer ${expected}`) {
      response.status(401).json({ error: "Not authorised." });
      return;
    }
  } else if (process.env.NODE_ENV === "production") {
    response.status(503).json({ error: "Cron secret is not configured." });
    return;
  }

  const result = await sweepExpiredOrders();
  response.json({ ok: true, released: result.released });
});
