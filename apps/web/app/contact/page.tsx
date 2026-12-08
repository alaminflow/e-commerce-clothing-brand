import type { Metadata } from "next";
import { ContactForm } from "@/components/contact-form";

export const metadata: Metadata = {
  title: "Contact",
  description: "Questions about an order, a repair, or a wholesale enquiry.",
};

export default function ContactPage() {
  return (
    <section className="shell legal-page contact-page">
      <p className="eyebrow">Get in touch</p>
      <h1>Contact.</h1>
      <p className="legal-lead">
        Questions about an order, a repair, or a wholesale enquiry. We answer every
        message ourselves, usually within one business day.
      </p>

      <div className="contact-grid">
        <ContactForm />

        <aside className="contact-aside">
          <h2>Write to us</h2>
          <p>
            <a href="mailto:care@rime.studio">care@rime.studio</a>
          </p>
          <h2>Studio</h2>
          <p>Rime Studio AS, Oslo, Norway</p>
          <h2>Returns and repairs</h2>
          <p>
            Start a return or repair by writing to the address above with your order
            number. We will send a prepaid label.
          </p>
        </aside>
      </div>
    </section>
  );
}
