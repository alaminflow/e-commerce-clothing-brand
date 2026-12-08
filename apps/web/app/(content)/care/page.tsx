import type { Metadata } from "next";
import { careGuide } from "@/lib/content";
export const metadata: Metadata = { title: "Care guide" };

export default function Page() {
  return (
    <article className="shell legal-page">
      <p className="eyebrow">Make it last</p>
      <h1>Care guide.</h1>
      <p className="legal-lead">
        A winter coat should outlive the fashion cycle. These four rules cover almost
        everything.
      </p>
      <div className="prose">
        {careGuide.map((item) => (
          <section key={item.title}>
            <h2>{item.title}</h2>
            <p>{item.body}</p>
          </section>
        ))}
      </div>
    </article>
  );
}
