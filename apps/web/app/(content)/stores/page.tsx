import type { Metadata } from "next";

export const metadata: Metadata = { title: "Stores" };

export default function Page() {
  return (
    <article className="shell legal-page">
      <p className="eyebrow">Visit us</p>
      <h1>Stores.</h1>
      <p className="legal-lead">Rime is online-only for now. There is no shop to visit.</p>
      <div className="prose">
        <p>
          We are based in Oslo and work from a studio rather than a storefront. If you
          would like to see a piece in person before buying, write to us and we can
          arrange a fitting at the studio.
        </p>
      </div>
      <a href="mailto:care@rime.studio" className="button button-solid">Arrange a fitting</a>
    </article>
  );
}
