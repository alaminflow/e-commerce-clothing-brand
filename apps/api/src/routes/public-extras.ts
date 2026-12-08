import { Router } from "express";
import { newsletterSchema, contactSchema } from "@rime/shared";
import { getDatabase } from "../db";
import { sendError, sendValidationError } from "../http";
import { verifyCsrf } from "../auth/middleware";

/**
 * Small public write endpoints: newsletter signup and the contact form.
 *
 * Both write to the database only. There is no email provider for the contact
 * form by design; messages are read in the admin inbox.
 */

export const publicExtrasRouter: Router = Router();

publicExtrasRouter.use(verifyCsrf);

publicExtrasRouter.post("/newsletter", async (request, response) => {
  const parsed = newsletterSchema.safeParse(request.body);
  if (!parsed.success) return sendValidationError(response, parsed.error);

  const db = await getDatabase();
  // A duplicate is a success from the shopper's point of view: they are on the
  // list either way. No second row is written.
  await db.execute(
    `insert into newsletter_subscribers (email) values ($1)
     on conflict (email) do nothing`,
    [parsed.data.email],
  );
  response.status(201).json({ ok: true });
});

publicExtrasRouter.post("/contact", async (request, response) => {
  const parsed = contactSchema.safeParse(request.body);
  if (!parsed.success) return sendValidationError(response, parsed.error);

  const db = await getDatabase();
  await db.execute(
    "insert into contact_messages (name, email, message) values ($1, $2, $3)",
    [parsed.data.name, parsed.data.email, parsed.data.message],
  );
  response.status(201).json({ ok: true });
});

publicExtrasRouter.get("/contact", async (_request, response) => {
  // Contact details are not secret, but this endpoint is only useful to the
  // storefront, so it exposes nothing beyond the addresses already on the site.
  response.json({
    email: "care@rime.studio",
    studio: "Rime Studio AS, Oslo",
  });
});

publicExtrasRouter.get("/shipping-rates", async (_request, response) => {
  const { shippingFor, FREE_SHIPPING_THRESHOLD_CENTS, STANDARD_SHIPPING_CENTS } = await import(
    "@rime/shared"
  );
  response.json({
    freeThresholdCents: FREE_SHIPPING_THRESHOLD_CENTS,
    standardCents: STANDARD_SHIPPING_CENTS,
    freeAtOrAbove: shippingFor(FREE_SHIPPING_THRESHOLD_CENTS),
    exampleBelow: shippingFor(FREE_SHIPPING_THRESHOLD_CENTS - 1),
  });
});

// A 404 for anything else under this router so it does not swallow real routes.
publicExtrasRouter.use((_request, response) => {
  sendError(response, 404, "Not found.");
});
