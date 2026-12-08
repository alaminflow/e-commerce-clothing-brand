import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductBuy } from "@/components/product-buy";
import { ProductCard } from "@/components/product-card";
import { formatPrice } from "@/lib/format";
import { getProduct, products, relatedProducts } from "@/lib/products";

type Params = Promise<{ slug: string }>;

export function generateStaticParams() {
  return products.map((product) => ({ slug: product.slug }));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const product = getProduct(slug);
  if (!product) return { title: "Piece not found" };
  return {
    title: product.name,
    description: product.summary,
    openGraph: {
      title: `${product.name} — Rime`,
      description: product.description,
      images: [{ url: product.image, width: 1000, height: 1250 }],
    },
  };
}

export default async function ProductPage({ params }: { params: Params }) {
  const { slug } = await params;
  const product = getProduct(slug);
  if (!product) notFound();

  const related = relatedProducts(product);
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
      price: (product.price / 100).toFixed(2),
      priceCurrency: "USD",
      availability: "https://schema.org/InStock",
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <div className="shell pdp">
        <div className="pdp-media">
          <Image
            src={product.image}
            alt={product.alt}
            fill
            priority
            sizes="(max-width: 960px) 100vw, 55vw"
          />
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

          <h1 className="pdp-title">{product.name}</h1>
          <p className="pdp-price">{formatPrice(product.price)}</p>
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
                <ul>
                  {product.details.map((detail) => (
                    <li key={detail}>{detail}</li>
                  ))}
                </ul>
              </div>
            </details>
            <details className="accordion">
              <summary>Materials &amp; care</summary>
              <div className="accordion-body">
                <p>{product.materials}</p>
                <p style={{ marginTop: 10 }}>{product.care}</p>
              </div>
            </details>
            <details className="accordion">
              <summary>Shipping &amp; returns</summary>
              <div className="accordion-body">
                <p>
                  Complimentary shipping on orders over $200, otherwise a flat $15.
                  Orders leave Oslo within 1–2 business days and arrive in 3–6 days.
                </p>
                <p style={{ marginTop: 10 }}>
                  Return unworn pieces within 30 days for a full refund. Repairs are
                  free for the life of the garment — write to care@rime.studio.
                </p>
              </div>
            </details>
          </div>
        </div>
      </div>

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
    </>
  );
}
