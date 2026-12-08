import Image from "next/image";
import Link from "next/link";
import { ProductCard } from "@/components/product-card";
import { featuredProducts, getProduct } from "@/lib/products";
import { ArrowIcon } from "@/components/icons";

const alsoInCollection = ["storm-anorak", "kvit-flannel", "trapper-beanie", "expedition-boot"]
  .map(getProduct)
  .filter((product): product is NonNullable<typeof product> => Boolean(product));

export default function HomePage() {
  return (
    <>
      <section className="hero">
        <div className="hero-media">
          <Image
            src="/images/hero-winter.jpg"
            alt="Three men in winter clothing walking across a snow-covered plain"
            fill
            priority
            sizes="100vw"
          />
        </div>
        <div className="hero-veil" />
        <div className="shell hero-content">
          <p className="hero-eyebrow">Winter 26 — The Cold Series</p>
          <h1>
            For the <em>long</em> winter.
          </h1>
          <p className="hero-copy">
            Down parkas, wool overcoats and merino knitwear for cold cities and
            long walks home. Designed in Oslo, made in small runs.
          </p>
          <div className="hero-actions">
            <Link href="/shop" className="button button-solid">
              Shop the collection
              <ArrowIcon className="icon-sm" />
            </Link>
            <Link href="/shop?category=Outerwear" className="button button-outline">
              Explore outerwear
            </Link>
          </div>
        </div>
      </section>

      <div className="trust">
        <div className="shell trust-inner">
          <p className="trust-item">
            <span className="trust-mark" aria-hidden="true" />
            Complimentary shipping over $200
          </p>
          <p className="trust-item">
            <span className="trust-mark" aria-hidden="true" />
            30-day returns, no questions
          </p>
          <p className="trust-item">
            <span className="trust-mark" aria-hidden="true" />
            Repairs for the life of the garment
          </p>
        </div>
      </div>

      <section className="section">
        <div className="shell">
          <div className="section-head">
            <div>
              <p className="eyebrow">The Winter Edit</p>
              <h2>Made for the cold months.</h2>
            </div>
            <Link href="/shop" className="section-link">
              View all pieces
              <ArrowIcon className="icon-xs" />
            </Link>
          </div>
          <div className="product-grid">
            {featuredProducts.map((product, index) => (
              <ProductCard key={product.slug} product={product} priority={index < 2} />
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="shell split">
          <div className="split-media">
            <Image
              src="/images/editorial-coat.jpg"
              alt="Man in a camel wool overcoat leaning against a brick wall"
              fill
              sizes="(max-width: 960px) 100vw, 50vw"
            />
          </div>
          <div className="split-copy">
            <p className="eyebrow">Our approach</p>
            <h2>Weather first. Everything else follows.</h2>
            <p>
              We start with the worst week of the year — sleet, wind, dark at
              four — and build backwards. Every seam, fill and fibre earns its
              place. Nothing else makes the cut.
            </p>
            <ul className="split-list">
              <li>
                <span>Materials</span>
                <span>Recycled down, Italian wool</span>
              </li>
              <li>
                <span>Construction</span>
                <span>Sealed seams, half-canvas</span>
              </li>
              <li>
                <span>Guarantee</span>
                <span>Repaired for life</span>
              </li>
            </ul>
          </div>
        </div>
      </section>

      <section className="section system">
        <div className="shell">
          <div className="system-top">
            <div>
              <p className="eyebrow">The system</p>
              <h2>Three layers. One winter.</h2>
            </div>
            <p>
              A wardrobe that works as a system: a base that manages moisture, a
              mid-layer that holds heat, and a shell that stops everything the
              sky throws at you. Buy once, wear it for a decade.
            </p>
          </div>
          <div className="system-grid">
            <article className="feature">
              <p className="feature-num">01</p>
              <h3>Shell</h3>
              <p>
                A three-layer membrane that keeps wind and wet out without the
                plastic rustle. Fully taped, fully repairable.
              </p>
            </article>
            <article className="feature">
              <p className="feature-num">02</p>
              <h3>Down</h3>
              <p>
                700-fill recycled down, traced from origin and tested to minus
                thirty. Warmth without the weight of a second coat.
              </p>
            </article>
            <article className="feature">
              <p className="feature-num">03</p>
              <h3>Repair</h3>
              <p>
                Free repairs for the life of the garment. Send it in, we will
                fix it, and send it back. No questions, no receipt needed.
              </p>
            </article>
          </div>
        </div>
      </section>

      <section className="band">
        <div className="band-media">
          <Image
            src="/images/editorial-b.jpg"
            alt="Three figures walking across a snow-covered plain"
            fill
            sizes="100vw"
          />
        </div>
        <div className="band-veil" />
        <div className="shell band-content">
          <p className="eyebrow">Field notes — Winter 26</p>
          <h2>Made for the walk home.</h2>
          <Link href="/shop" className="band-link">
            Shop winter 26
            <ArrowIcon className="icon-xs" />
          </Link>
        </div>
      </section>

      <section className="section">
        <div className="shell">
          <div className="section-head">
            <div>
              <p className="eyebrow">Also in the collection</p>
              <h2>The rest of the kit.</h2>
            </div>
            <Link href="/shop" className="section-link">
              Shop all
              <ArrowIcon className="icon-xs" />
            </Link>
          </div>
          <div className="product-grid">
            {alsoInCollection.map((product) => (
              <ProductCard key={product.slug} product={product} />
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
