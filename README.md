# Rime

A complete storefront for a men's winter clothing label: editorial home page,
filterable shop, product pages, a persistent cart, and Stripe Checkout.

Built with Next.js 16 (App Router), React 19, TypeScript and hand-written CSS.
No UI framework, no component library — the design system lives in
`app/globals.css`.

## Run it locally

```bash
pnpm install
cp .env.example .env.local
pnpm dev
```

Open http://localhost:3000.

## Payments

Checkout is handled by Stripe Checkout (hosted payment page), so no card data
touches this app.

1. Create a Stripe account and copy your **secret key** from
   https://dashboard.stripe.com/apikeys.
2. Put it in `.env.local`:

   ```bash
   STRIPE_SECRET_KEY=sk_test_...
   NEXT_PUBLIC_SITE_URL=http://localhost:3000
   ```

3. Test with card `4242 4242 4242 4242`, any future expiry and any CVC.

Without a key the store runs in **demo mode**: checkout redirects to the
confirmation page without charging anyone. This is deliberate, so the full flow
can be reviewed before a key is added.

Prices are defined server-side in `lib/products.ts`; the checkout API ignores
any price sent from the browser, so totals cannot be tampered with.

## Deploy today

The fastest path is Vercel:

```bash
pnpm dlx vercel
```

Set `STRIPE_SECRET_KEY` and `NEXT_PUBLIC_SITE_URL` (your production domain) in
the Vercel project settings, then redeploy. Any Node host works too:

```bash
pnpm build
pnpm start
```

Before going live, switch Stripe to live keys, add your real domain, and replace
the demo catalogue.

## Editing the catalogue

Everything about a product lives in `lib/products.ts`: name, price (in cents),
category, colour, sizes, copy, materials and image. Images are in
`public/images/products/` at 4:5 (1000 × 1250).

Categories drive the shop filters, and `featured: true` puts a product in the
home page's Winter Edit. Remove it to swap in something else.

## What's included

- Home page: hero, trust strip, featured edit, brand story, materials, field
  note band, secondary product row
- Shop: category filters and sorting via URL parameters (shareable, server
  rendered)
- Product pages: size selection, quantity, add to bag, details accordions,
  related pieces, Product JSON-LD
- Cart drawer: quantity controls, free-shipping meter, persisted in
  localStorage
- Checkout: Stripe Checkout session created server-side, confirmation page with
  order summary from Stripe
- Responsive layout, keyboard navigation, reduced-motion support, focus states

## Notes

- Demo photography is licensed from Pexels and is meant as a placeholder for a
  real shoot.
- The newsletter form is a front-end demo; wire it to your ESP (Klaviyo, Resend,
  Mailchimp) before launch.
- For order fulfilment, add a Stripe webhook endpoint
  (`checkout.session.completed`) and fulfil from there. The confirmation page is
  for the customer, not the source of truth for payment.
