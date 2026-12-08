import type { Metadata } from "next";
import { LEGAL_REVIEWED } from "@/lib/content";

export const metadata: Metadata = {
  title: "Terms",
  robots: { index: false },
};

export default function TermsPage() {
  return (
    <article className="shell legal-page">
      <p className="eyebrow">Legal</p>
      <h1>Terms of sale.</h1>
      <p className="legal-updated">Last updated {LEGAL_REVIEWED}</p>
      <p className="legal-note">
        This is a template pending review by a qualified lawyer, and should be checked
        before launch.
      </p>

      <div className="prose">
        <h2>Who we are</h2>
        <p>
          Rime Studio AS, Oslo, Norway. These terms apply to every order placed on this
          site.
        </p>

        <h2>Orders and pricing</h2>
        <p>
          All prices are in US dollars and include the amount we charge. An order is a
          contract once payment is taken and we have emailed you a confirmation. If a
          price is listed in error, we may cancel and refund the order before it ships.
        </p>

        <h2>Payment</h2>
        <p>
          Payment is handled by Stripe. We never see or store your card details. Your
          order is not paid until Stripe confirms it, which is also when we reserve your
          stock.
        </p>

        <h2>Delivery</h2>
        <p>
          We ship from Oslo within one to two business days. Delivery times depend on the
          destination and are estimates, not guarantees. Risk passes to you when the
          parcel is delivered.
        </p>

        <h2>Returns</h2>
        <p>
          Unworn pieces can be returned within thirty days for a full refund, following
          our returns policy.
        </p>

        <h2>Repairs</h2>
        <p>
          Repairs are free for the life of the garment for faults in our workmanship.
          Wear and tear is repaired for the cost of materials.
        </p>

        <h2>Liability</h2>
        <p>
          We are not liable for indirect losses. Nothing in these terms limits any right
          you have under mandatory consumer law.
        </p>
      </div>
    </article>
  );
}
