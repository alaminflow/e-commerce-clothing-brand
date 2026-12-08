import type { Metadata } from "next";
import { materials } from "@/lib/content";
export const metadata: Metadata = { title: "Our materials" };

export default function Page() {
  return (
    <article className="shell legal-page">
      <p className="eyebrow">What it is made of</p>
      <h1>Our materials.</h1>
      <p className="legal-lead">
        We choose materials for how they behave on the worst day of the year, not how
        they look under studio light.
      </p>
      <div className="prose-grid">
        {materials.map((item) => (
          <section key={item.title}>
            <h2>{item.title}</h2>
            <p>{item.body}</p>
          </section>
        ))}
      </div>
    </article>
  );
}
