import type { Metadata } from "next";
import Link from "next/link";
import { ProductCard } from "@/components/product-card";
import { getProducts } from "@/lib/api";
import { categories } from "@/lib/products";

export const revalidate = 30;

type SearchParams = Promise<{
  category?: string;
  sort?: string;
  q?: string;
  size?: string;
  minPrice?: string;
  maxPrice?: string;
}>;

const sortOptions = [
  { value: "featured", label: "Featured" },
  { value: "price-asc", label: "Price low" },
  { value: "price-desc", label: "Price high" },
  { value: "name", label: "A–Z" },
];

const SIZE_FILTERS = ["XS", "S", "M", "L", "XL", "XXL", "One size"];

const PRICE_FILTERS = [
  { value: "0-150", label: "Under $150", min: 0, max: 15_000 },
  { value: "150-300", label: "$150–$300", min: 15_000, max: 30_000 },
  { value: "300-500", label: "$300–$500", min: 30_000, max: 50_000 },
  { value: "500-", label: "$500+", min: 50_000, max: undefined },
];

export async function generateMetadata({
  searchParams,
}: {
  searchParams: SearchParams;
}): Promise<Metadata> {
  const { category } = await searchParams;
  const valid = categories.includes(category as never);
  return {
    title: valid ? `${category} — Shop` : "Shop the collection",
    description: valid
      ? `Shop Rime ${category?.toLowerCase()} — winter clothing designed in Oslo.`
      : "Shop the full Rime winter collection: down parkas, wool overcoats, merino knitwear and accessories.",
  };
}

export default async function ShopPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;

  const activeCategory = categories.includes(params.category as never)
    ? (params.category as string)
    : null;
  const activeSort = sortOptions.some((option) => option.value === params.sort)
    ? (params.sort as string)
    : "featured";
  const query = typeof params.q === "string" ? params.q.trim() : "";
  const size = typeof params.size === "string" ? params.size : null;
  const priceKey = typeof params.minPrice === "string" ? `${params.minPrice}-${params.maxPrice ?? ""}` : null;
  const price = PRICE_FILTERS.find((option) => option.value === priceKey) ?? null;

  let list = await getProducts({
    q: query || undefined,
    size: size ? [size] : undefined,
    minPrice: price?.min,
    maxPrice: price?.max,
  });

  if (activeCategory) list = list.filter((product) => product.category === activeCategory);

  if (activeSort === "price-asc") list = [...list].sort((a, b) => a.effectivePriceCents - b.effectivePriceCents);
  if (activeSort === "price-desc") list = [...list].sort((a, b) => b.effectivePriceCents - a.effectivePriceCents);
  if (activeSort === "name") list = [...list].sort((a, b) => a.name.localeCompare(b.name));
  if (activeSort === "featured") {
    list = [...list].sort((a, b) => Number(b.featured) - Number(a.featured));
  }

  function href(next: {
    category?: string | null;
    sort?: string;
    size?: string | null;
    price?: string | null;
  }) {
    const search = new URLSearchParams();
    const category = next.category === undefined ? activeCategory : next.category;
    const sort = next.sort ?? activeSort;
    const sizeValue = next.size === undefined ? size : next.size;
    const priceValue = next.price === undefined ? priceKey : next.price;
    if (category) search.set("category", category);
    if (sort && sort !== "featured") search.set("sort", sort);
    if (query) search.set("q", query);
    if (sizeValue) search.set("size", sizeValue);
    if (priceValue) {
      const [min, max] = priceValue.split("-");
      if (min) search.set("minPrice", min);
      if (max) search.set("maxPrice", max);
    }
    const value = search.toString();
    return value ? `/shop?${value}` : "/shop";
  }

  const clearHref = query ? `/shop?q=${encodeURIComponent(query)}` : "/shop";

  return (
    <section className="shell">
      <header className="shop-head">
        <p className="eyebrow">{query ? `Search: ${query}` : (activeCategory ?? "The collection")}</p>
        <h1>{query ? `Results for “${query}”` : (activeCategory ?? "The winter collection")}</h1>
        <p className="shop-intro">
          {products.lengthLabel(list.length)}
        </p>
      </header>

      <div className="filters">
        <div className="filter-group" aria-label="Filter by category">
          <Link href={href({ category: null })} className={`filter-link${!activeCategory ? " is-active" : ""}`}>
            All
          </Link>
          {categories.map((category) => (
            <Link
              key={category}
              href={href({ category })}
              className={`filter-link${activeCategory === category ? " is-active" : ""}`}
            >
              {category}
            </Link>
          ))}
        </div>
        <div className="sort-group" aria-label="Sort products">
          {sortOptions.map((option) => (
            <Link
              key={option.value}
              href={href({ sort: option.value })}
              className={`sort-link${activeSort === option.value ? " is-active" : ""}`}
            >
              {option.label}
            </Link>
          ))}
        </div>
      </div>

      <div className="filters filters-secondary">
        <div className="filter-group" aria-label="Filter by size">
          <span className="filter-label">Size</span>
          <Link href={href({ size: null })} className={`filter-link${!size ? " is-active" : ""}`}>
            Any
          </Link>
          {SIZE_FILTERS.map((value) => (
            <Link
              key={value}
              href={href({ size: value })}
              className={`filter-link${size === value ? " is-active" : ""}`}
            >
              {value}
            </Link>
          ))}
        </div>
        <div className="filter-group" aria-label="Filter by price">
          <span className="filter-label">Price</span>
          <Link href={href({ price: null })} className={`filter-link${!price ? " is-active" : ""}`}>
            Any
          </Link>
          {PRICE_FILTERS.map((option) => (
            <Link
              key={option.value}
              href={href({ price: option.value })}
              className={`filter-link${price?.value === option.value ? " is-active" : ""}`}
            >
              {option.label}
            </Link>
          ))}
        </div>
      </div>

      <div className="shop-results">
        <p>
          <strong>{list.length}</strong> {list.length === 1 ? "piece" : "pieces"}
          {activeCategory ? ` in ${activeCategory.toLowerCase()}` : ""}
          {size ? ` in size ${size}` : ""}
        </p>
        <p>Ships within 1–2 business days</p>
      </div>

      {list.length === 0 ? (
        <div className="empty-state">
          <p>
            {query
              ? `Nothing matched “${query}”. Try a different word, or browse the full collection.`
              : "No pieces match those filters."}
          </p>
          <Link href={clearHref} className="button" style={{ marginTop: 20 }}>
            Clear filters
          </Link>
        </div>
      ) : (
        <div className="shop-grid">
          {list.map((product, index) => (
            <ProductCard key={product.slug} product={product} priority={index < 3} />
          ))}
        </div>
      )}
    </section>
  );
}

const products = {
  lengthLabel(count: number) {
    return count === 1
      ? "One piece matches your filters."
      : `${count} pieces match your filters.`;
  },
};
