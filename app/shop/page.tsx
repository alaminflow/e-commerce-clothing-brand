import type { Metadata } from "next";
import Link from "next/link";
import { ProductCard } from "@/components/product-card";
import { categories, products, type Category } from "@/lib/products";

type SearchParams = Promise<{ category?: string; sort?: string }>;

const sortOptions = [
  { value: "featured", label: "Featured" },
  { value: "price-asc", label: "Price low" },
  { value: "price-desc", label: "Price high" },
  { value: "name", label: "A–Z" },
];

export async function generateMetadata({
  searchParams,
}: {
  searchParams: SearchParams;
}): Promise<Metadata> {
  const { category } = await searchParams;
  const valid = categories.includes(category as Category);
  return {
    title: valid ? `${category} — Shop` : "Shop the collection",
    description: valid
      ? `Shop Rime ${category?.toLowerCase()} — winter clothing designed in Oslo.`
      : "Shop the full Rime winter collection: down parkas, wool overcoats, merino knitwear and accessories.",
  };
}

export default async function ShopPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const activeCategory = categories.includes(params.category as Category)
    ? (params.category as Category)
    : null;
  const activeSort: string =
    typeof params.sort === "string" && sortOptions.some((option) => option.value === params.sort)
      ? params.sort
      : "featured";

  let list = activeCategory
    ? products.filter((product) => product.category === activeCategory)
    : [...products];

  if (activeSort === "price-asc") list = [...list].sort((a, b) => a.price - b.price);
  if (activeSort === "price-desc") list = [...list].sort((a, b) => b.price - a.price);
  if (activeSort === "name") list = [...list].sort((a, b) => a.name.localeCompare(b.name));
  if (activeSort === "featured") {
    list = [...list].sort(
      (a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)),
    );
  }

  const categoryHref = (category: Category | null) => {
    const query = new URLSearchParams();
    if (category) query.set("category", category);
    if (activeSort !== "featured") query.set("sort", activeSort);
    const value = query.toString();
    return value ? `/shop?${value}` : "/shop";
  };

  const sortHref = (sort: string) => {
    const query = new URLSearchParams();
    if (activeCategory) query.set("category", activeCategory);
    if (sort !== "featured") query.set("sort", sort);
    const value = query.toString();
    return value ? `/shop?${value}` : "/shop";
  };

  return (
    <section className="shell">
      <header className="shop-head">
        <p className="eyebrow">{activeCategory ?? "The collection"}</p>
        <h1>{activeCategory ?? "The winter collection"}</h1>
        <p className="shop-intro">
          Twelve pieces built as one system. Layer them, wear them hard, and send
          them back for repair when they need it.
        </p>
      </header>

      <div className="filters">
        <div className="filter-group" aria-label="Filter by category">
          <Link
            href={categoryHref(null)}
            className={`filter-link${activeCategory === null ? " is-active" : ""}`}
          >
            All
          </Link>
          {categories.map((category) => (
            <Link
              key={category}
              href={categoryHref(category)}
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
              href={sortHref(option.value)}
              className={`sort-link${activeSort === option.value ? " is-active" : ""}`}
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
        </p>
        <p>Ships within 1–2 business days</p>
      </div>

      {list.length === 0 ? (
        <div className="empty-state">
          <p>Nothing here yet. Try another category.</p>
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
