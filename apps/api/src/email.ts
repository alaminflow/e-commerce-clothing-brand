import { formatPrice } from "@rime/shared";
import { getDatabase } from "./db";

/**
 * Transactional email.
 *
 * Every message is written to the email_outbox table before it is sent. The
 * unique key on (order_id, kind) is what makes a replayed webhook unable to
 * send a second time: the insert itself fails, so no second send happens.
 *
 * With no RESEND_API_KEY the row is written and left unsent, which keeps the
 * whole flow reviewable locally without an account.
 */

type OutboxRow = {
  id: string;
  to_email: string;
  subject: string;
  html: string;
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function greeting(name: string | null | undefined): string {
  const clean = typeof name === "string" ? name.trim() : "";
  return clean ? `Hello ${escapeHtml(clean.split(" ")[0])},` : "Hello,";
}

async function enqueueAndSend(input: {
  orderId: string;
  kind: "confirmation" | "shipment";
  toEmail: string;
  subject: string;
  html: string;
  customerName?: string | null;
}) {
  const db = await getDatabase();

  let row: OutboxRow;
  try {
    const inserted = await db.execute(
      `insert into email_outbox (order_id, kind, to_email, subject, html)
       values ($1, $2, $3, $4, $5)
       on conflict (order_id, kind) do nothing
       returning id, to_email, subject, html`,
      [input.orderId, input.kind, input.toEmail, input.subject, input.html],
    );
    // Empty means a row already existed: this message has been handled.
    if (inserted.length === 0) return { sent: false, duplicate: true };
    row = inserted[0] as unknown as OutboxRow;
  } catch (error) {
    console.error("Could not enqueue email", error);
    return { sent: false, duplicate: false };
  }

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    // Local mode: the row stays unsent, which is exactly what the tests read.
    return { sent: false, duplicate: false };
  }

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: process.env.RESEND_FROM ?? "Rime <orders@rime.studio>",
        to: [row.to_email],
        subject: row.subject,
        html: row.html,
      }),
    });

    if (!response.ok) {
      console.error("Resend rejected the message", response.status);
      return { sent: false, duplicate: false };
    }

    const data = (await response.json()) as { id?: string };
    await db.execute(
      "update email_outbox set sent_at = now(), provider_id = $1 where id = $2",
      [data.id ?? null, row.id],
    );
    return { sent: true, duplicate: false };
  } catch (error) {
    console.error("Resend request failed", error);
    return { sent: false, duplicate: false };
  }
}

/** Sends the receipt for a paid order. Called from the Stripe webhook. */
export async function sendOrderConfirmation(orderId: string) {
  const db = await getDatabase();
  const orderRows = await db.execute(
    "select id, email, customer_name, order_number, total_cents, status from orders where id = $1",
    [orderId],
  );
  const order = orderRows[0];
  if (!order) return { sent: false, duplicate: false };

  // Demo orders never emailed, because no money moved.
  if (order.status === "pending_payment") return { sent: false, duplicate: false };

  const items = await db.execute(
    "select product_name, size, quantity, line_total_cents from order_items where order_id = $1",
    [orderId],
  );

  const itemHtml = items
    .map(
      (item) => `
      <tr>
        <td style="padding:8px 0">${escapeHtml(String(item.product_name))} — ${escapeHtml(String(item.size))} × ${Number(item.quantity)}</td>
        <td style="padding:8px 0;text-align:right">${formatPrice(Number(item.line_total_cents))}</td>
      </tr>`,
    )
    .join("");

  const html = `
    <div style="font-family:Georgia,serif;max-width:560px;margin:0 auto;color:#121413">
      <h1 style="font-weight:400;font-size:28px">Thank you for your order.</h1>
      <p>${greeting(order.customer_name as string | null)}</p>
      <p>We have your order <strong>${escapeHtml(String(order.order_number))}</strong> and will let you know again when it leaves Oslo.</p>
      <table style="width:100%;border-collapse:collapse;margin-top:24px">${itemHtml}
        <tr><td style="padding-top:12px;border-top:1px solid #d8d2c5"><strong>Total</strong></td>
        <td style="padding-top:12px;border-top:1px solid #d8d2c5;text-align:right"><strong>${formatPrice(Number(order.total_cents))}</strong></td></tr>
      </table>
      <p style="margin-top:24px;color:#6d6e66">Rime Studio, Oslo</p>
    </div>`;

  return enqueueAndSend({
    orderId,
    kind: "confirmation",
    toEmail: String(order.email),
    subject: `Your Rime order ${order.order_number}`,
    html,
    customerName: order.customer_name as string | null,
  });
}

/** Tells the customer their order is on its way. No tracking link exists. */
export async function sendShipmentNotice(orderId: string) {
  const db = await getDatabase();
  const orderRows = await db.execute(
    "select id, email, customer_name, order_number from orders where id = $1",
    [orderId],
  );
  const order = orderRows[0];
  if (!order) return { sent: false, duplicate: false };

  const html = `
    <div style="font-family:Georgia,serif;max-width:560px;margin:0 auto;color:#121413">
      <h1 style="font-weight:400;font-size:28px">Your order is on its way.</h1>
      <p>${greeting(order.customer_name as string | null)}</p>
      <p>Order <strong>${escapeHtml(String(order.order_number))}</strong> has left Oslo and should arrive within three to six business days.</p>
      <p style="margin-top:24px;color:#6d6e66">Rime Studio, Oslo</p>
    </div>`;

  return enqueueAndSend({
    orderId,
    kind: "shipment",
    toEmail: String(order.email),
    subject: `Your Rime order ${order.order_number} has shipped`,
    html,
    customerName: order.customer_name as string | null,
  });
}
