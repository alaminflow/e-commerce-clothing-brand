import type { Metadata } from "next";
import { LEGAL_REVIEWED } from "@/lib/content";

export const metadata: Metadata = {
  title: "Privacy",
  robots: { index: false },
};

export default function PrivacyPage() {
  return (
    <article className="shell legal-page">
      <p className="eyebrow">Legal</p>
      <h1>Privacy policy.</h1>
      <p className="legal-updated">Last updated {LEGAL_REVIEWED}</p>
      <p className="legal-note">
        This is a template pending review by a qualified lawyer. It describes how Rime
        Studio AS actually handles data, but it is not legal advice and should be
        checked before launch.
      </p>

      <div className="prose">
        <h2>What we collect</h2>
        <p>
          Your name, email address, shipping address and order history. If you create
          an account, we also store a hashed password — never the password itself.
          Payment card details are handled by Stripe and never touch our servers.
        </p>

        <h2>Why we collect it</h2>
        <p>
          To take payment, deliver your order, handle returns and repairs, and answer
          your questions. If you join the newsletter, we use your email only to send
          it.
        </p>

        <h2>Who we share it with</h2>
        <p>
          Stripe for payments, Resend for transactional email, and our shipping
          carriers. These providers process data on our behalf and are not permitted to
          use it for anything else.
        </p>

        <h2>How long we keep it</h2>
        <p>
          Order records are kept for accounting and warranty purposes. You can ask us to
          delete everything else, including your account and newsletter subscription, at
          any time.
        </p>

        <h2>Your rights</h2>
        <p>
          You can ask for a copy of your data, ask us to correct it, or ask us to delete
          it. Write to <a href="mailto:care@rime.studio">care@rime.studio</a> and we will
          respond within thirty days.
        </p>

        <h2>Cookies</h2>
        <p>
          We use one cookie to keep you signed in and one to protect forms against
          cross-site requests. We do not use advertising or tracking cookies.
        </p>
      </div>
    </article>
  );
}
