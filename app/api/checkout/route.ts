import { NextResponse } from "next/server";
import Stripe from "stripe";
import { getProduct } from "@/lib/products";
import { FREE_SHIPPING_THRESHOLD, STANDARD_SHIPPING } from "@/lib/format";

type IncomingItem = { slug?: unknown; size?: unknown; qty?: unknown };

export async function POST(request: Request) {
  let payload: { items?: IncomingItem[] };
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const items = Array.isArray(payload.items) ? payload.items : [];
  if (items.length === 0 || items.length > 50) {
    return NextResponse.json({ error: "Your bag is empty." }, { status: 400 });
  }

  const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = [];
  let subtotal = 0;
  const summary: string[] = [];

  for (const item of items) {
    if (typeof item.slug !== "string" || typeof item.size !== "string") {
      return NextResponse.json({ error: "Invalid item in bag." }, { status: 400 });
    }
    const product = getProduct(item.slug);
    const qty = Math.floor(Number(item.qty));
    if (!product || !Number.isFinite(qty) || qty < 1 || qty > 20) {
      return NextResponse.json({ error: "Invalid item in bag." }, { status: 400 });
    }
    if (!product.sizes.includes(item.size)) {
      return NextResponse.json(
        { error: `Size ${item.size} is no longer available for ${product.name}.` },
        { status: 400 },
      );
    }

    subtotal += product.price * qty;
    summary.push(`${qty} × ${product.name} (${item.size})`);

    lineItems.push({
      quantity: qty,
      price_data: {
        currency: "usd",
        unit_amount: product.price,
        product_data: {
          name: product.name,
          description: `${product.color} · Size ${item.size}`,
        },
      },
    });
  }

  const secret = process.env.STRIPE_SECRET_KEY;

  // Demo mode: no Stripe key configured yet. Let the flow complete so the
  // storefront can be reviewed end to end, without charging anyone.
  if (!secret) {
    return NextResponse.json({ url: "/checkout/success?demo=1", demo: true });
  }

  const origin =
    request.headers.get("origin") ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    "http://localhost:3000";

  const stripe = new Stripe(secret);
  const freeShipping = subtotal >= FREE_SHIPPING_THRESHOLD;

  try {
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      line_items: lineItems,
      allow_promotion_codes: true,
      shipping_address_collection: {
        allowed_countries: ["US", "CA", "GB", "NO", "SE", "DK", "DE", "FR", "NL", "AU"],
      },
      shipping_options: [
        {
          shipping_rate_data: {
            type: "fixed_amount",
            fixed_amount: { amount: freeShipping ? 0 : STANDARD_SHIPPING, currency: "usd" },
            display_name: freeShipping ? "Complimentary shipping" : "Standard shipping",
            delivery_estimate: {
              minimum: { unit: "business_day", value: 3 },
              maximum: { unit: "business_day", value: 6 },
            },
          },
        },
      ],
      success_url: `${origin}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/shop`,
      metadata: {
        items: summary.join("; ").slice(0, 490),
      },
    });

    if (!session.url) {
      return NextResponse.json({ error: "Stripe did not return a checkout URL." }, { status: 502 });
    }

    return NextResponse.json({ url: session.url });
  } catch (error) {
    console.error("Stripe checkout error", error);
    return NextResponse.json(
      { error: "Checkout is temporarily unavailable. Please try again." },
      { status: 502 },
    );
  }
}
