import type { Metadata } from "next";

export const metadata: Metadata = { title: "Stockists" };

export default function Page() {
  return (
    <article className="shell legal-page">
      <p className="eyebrow">Where to find us</p>
      <h1>Stockists.</h1>
      <p className="legal-lead">
        Rime is sold directly from this site. We have no retail partners yet.
      </p>
      <div className="prose">
        <p>
          We sell direct so that the whole margin goes into the garment rather than a
          shop counter. That also means every order comes from the same bench in Oslo,
          wrapped by the same people who made it.
        </p>
        <p>
          If you run a shop and would like to stock Rime, write to{" "}
          <a href="mailto:care@rime.studio">care@rime.studio</a> with a little about
          your store. We are opening a small number of wholesale accounts.
        </p>
      </div>
    </article>
  );
}
