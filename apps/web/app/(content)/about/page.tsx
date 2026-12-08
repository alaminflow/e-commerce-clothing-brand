import type { Metadata } from "next";
import { aboutStory } from "@/lib/content";
export const metadata: Metadata = { title: "Our story" };

export default function Page() {
  return (
    <article className="shell legal-page">
      <p className="eyebrow">Designed in Oslo</p>
      <h1>Our story.</h1>
      <div className="prose">
        {aboutStory.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
      </div>
      <p className="legal-note">
        Questions about the brand or a wholesale enquiry? Write to {" "}
        <a href="mailto:care@rime.studio">care@rime.studio</a>.
      </p>
    </article>
  );
}
