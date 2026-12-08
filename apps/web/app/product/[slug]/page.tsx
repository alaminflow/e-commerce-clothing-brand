import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductBuy } from "@/components/product-buy";
import { ProductCard } from "@/components/product-card";
import { WishlistButton } from "@/components/wishlist-button";
import { getProduct } from "@/lib/api";
import { formatPrice } from "@rime/shared";

export const revalidate = 30;

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const data = await getProduct(slug);
  if (!data) return { title: "Piece not found" };
  return {
    title: data.product.name,
    description: data.product.summary,
    openGraph: {
      title: `${data.product.name} — Rime`,
      description: data.product.description,
      images: [{ url: data.product.image, width: 1000, height: 1250 }],
    },
  };
}

export default async function ProductPage({ params }: { params: Params }) {
  const { slug } = await params;
  const data = await getProduct(slug);
  if (!data) notFound();

  const { product, reviews, related } = data;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.description,
    image: product.image,
    color: product.color,
    brand: { "@type": "Brand", name: "Rime" },
    offers: {
      "@type": "Offer",
      price: (product.effectivePriceCents / 100).toFixed(2),
      priceCurrency: "USD",
      availability: product.variants.some((variant) => variant.inStock)
        ? "https://schema.org/InStock"
        : "https://schema.org/OutOfStock",
    },
    ...(product.rating.count > 0
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: product.rating.average,
            reviewCount: product.rating.count,
          },
        }
      : {}),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <div className="shell pdp">
        <div className="pdp-media">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={product.image} alt={product.alt} />
        </div>

        <div className="pdp-info">
          <nav className="breadcrumb" aria-label="Breadcrumb">
            <Link href="/">Home</Link>
            <span>/</span>
            <Link href="/shop">Shop</Link>
            <span>/</span>
            <Link href={`/shop?category=${product.category}`}>{product.category}</Link>
            <span>/</span>
            <span aria-current="page">{product.name}</span>
          </nav>

          <div className="pdp-title-row">
            <h1 className="pdp-title">{product.name}</h1>
            <WishlistButton productId={product.id} name={product.name} />
          </div>
          <p className="pdp-price">
            {product.onSale ? (
              <>
                <span>{formatPrice(product.effectivePriceCents)}</span>{" "}
                <s className="pdp-was">{formatPrice(product.priceCents)}</s>
              </>
            ) : (
              formatPrice(product.priceCents)
            )}
          </p>

          {product.rating.count > 0 && (
            <p className="pdp-rating">
              {"★".repeat(Math.round(product.rating.average))}{" "}
              {product.rating.average.toFixed(1)} · {product.rating.count}{" "}
              {product.rating.count === 1 ? "review" : "reviews"}
            </p>
          )}

          <p className="pdp-summary">{product.description}</p>

          <div style={{ marginTop: 16 }}>
            <p className="option-label">
              <span>Colour</span>
              <span>{product.color}</span>
            </p>
          </div>

          <ProductBuy product={product} />

          <div className="accordions">
            <details className="accordion" open>
              <summary>Details</summary>
              <div className="accordion-body">
                <p>{product.summary}</p>
              </div>
            </details>
            <details className="accordion">
              <summary>Shipping &amp; returns</summary>
              <div className="accordion-body">
                <p>
                  Complimentary shipping on orders over $200, otherwise a flat $15. Orders
                  leave Oslo within 1–2 business days and arrive in 3–6 days.
                </p>
                <p style={{ marginTop: 10 }}>
                  Return unworn pieces within 30 days for a full refund. Repairs are free
                  for the life of the garment — write to care@rime.studio.
                </p>
              </div>
            </details>
            <details className="accordion">
              <summary>Care</summary>
              <div className="accordion-body">
                <p>
                  Treat it as a piece you intend to keep. Follow the care label, air it
                  rather than washing it, and send it back for repair when it needs one.
                </p>
              </div>
            </details>
          </div>
        </div>
      </div>

      {reviews.length > 0 && (
        <section className="shell reviews-section">
          <div className="section-head">
            <div>
              <p className="eyebrow">What people say</p>
              <h2>Reviews.</h2>
            </div>
          </div>
          <ul className="review-list">
            {reviews.map((review) => (
              <li key={review.id} className="review">
                <p className="review-stars" aria-label={`${review.rating} out of 5`}>
                  {"★".repeat(review.rating)}
                  <span className="visually-hidden"> out of 5</span>
                </p>
                <p className="review-body">{review.body}</p>
                <p className="review-author">{review.author}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {related.length > 0 && (
        <section className="shell related">
          <div className="section-head">
            <div>
              <p className="eyebrow">Pairs well with</p>
              <h2>Complete the kit.</h2>
            </div>
            <Link href="/shop" className="section-link">
              Shop all
            </Link>
          </div>
          <div className="product-grid">
            {related.map((item) => (
              <ProductCard key={item.slug} product={item} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}
