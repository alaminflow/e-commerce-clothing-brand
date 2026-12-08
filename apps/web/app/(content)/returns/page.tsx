import type { Metadata } from "next";
import { returnsPolicy } from "@/lib/content";
export const metadata: Metadata = { title: "Returns" };

export default function Page() {
  return (
    <article className="shell legal-page">
      <p className="eyebrow">Peace of mind</p>
      <h1>Returns.</h1>
      <p className="legal-lead">{returnsPolicy.intro}</p>
      <div className="prose">
        {returnsPolicy.sections.map((section) => (
          <section key={section.title}>
            <h2>{section.title}</h2>
            <p>{section.body}</p>
          </section>
        ))}
      </div>
      <a href="mailto:care@rime.studio" className="button button-solid">Start a return</a>
    </article>
  );
}
