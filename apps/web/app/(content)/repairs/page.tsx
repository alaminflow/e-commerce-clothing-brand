import type { Metadata } from "next";
import { repairs } from "@/lib/content";
export const metadata: Metadata = { title: "Repairs" };

export default function Page() {
  return (
    <article className="shell legal-page">
      <p className="eyebrow">For the life of the garment</p>
      <h1>Repairs.</h1>
      <p className="legal-lead">
        Free repairs for the life of the garment. Send it in, we fix it, we send it
        back. No receipt needed.
      </p>
      <div className="prose">
        {repairs.map((item) => (
          <section key={item.title}>
            <h2>{item.title}</h2>
            <p>{item.body}</p>
          </section>
        ))}
      </div>
      <a href="mailto:care@rime.studio" className="button button-solid">Start a repair</a>
    </article>
  );
}
