import type { Metadata } from "next";
import { faqs } from "@/lib/content";
export const metadata: Metadata = { title: "FAQ" };

export default function Page() {
  return (
    <article className="shell legal-page">
      <p className="eyebrow">Questions</p>
      <h1>Frequently asked.</h1>
      <div className="faq">
        {faqs.map((item) => (
          <details key={item.q} className="accordion">
            <summary>{item.q}</summary>
            <div className="accordion-body">
              <p>{item.a}</p>
            </div>
          </details>
        ))}
      </div>
      <p className="legal-note">
        Still stuck? Write to <a href="mailto:care@rime.studio">care@rime.studio</a> and a
        person will answer.
      </p>
    </article>
  );
}
