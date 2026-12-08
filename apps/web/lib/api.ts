import type { ProductView, ReviewView } from "@rime/shared";

/**
 * The storefront reads the catalogue from the API, not from a module in the
 * repo. That is what lets the owner add a product and see it on the shop
 * without a redeploy.
 *
 * Server components call these directly. If the API is unreachable the page
 * still renders an empty catalogue rather than crashing the whole storefront.
 */

const API_BASE =
  process.env.API_BASE_URL ??
  process.env.NEXT_PUBLIC_API_URL ??
  "http://localhost:4000";

type ProductsResponse = { products: ProductView[]; total: number };
type ProductResponse = {
  product: ProductView;
  reviews: ReviewView[];
  related: ProductView[];
};

async function apiFetch<T>(path: string, revalidateSeconds = 60): Promise<T | null> {
  try {
    const response = await fetch(`${API_BASE}${path}`, {
      next: { revalidate: revalidateSeconds },
    });
    if (!response.ok) return null;
    return (await response.json()) as T;
  } catch {
    return null;
  }
}

export type CatalogueQuery = {
  category?: string;
  q?: string;
  size?: string[];
  minPrice?: number;
  maxPrice?: number;
};

function queryString(query: CatalogueQuery): string {
  const params = new URLSearchParams();
  if (query.category) params.set("category", query.category);
  if (query.q) params.set("q", query.q);
  if (query.size?.length) params.set("size", query.size.join(","));
  if (typeof query.minPrice === "number") params.set("minPrice", String(query.minPrice));
  if (typeof query.maxPrice === "number") params.set("maxPrice", String(query.maxPrice));
  const value = params.toString();
  return value ? `?${value}` : "";
}

export async function getProducts(query: CatalogueQuery = {}): Promise<ProductView[]> {
  const data = await apiFetch<ProductsResponse>(
    `/catalogue/products${queryString(query)}`,
  );
  return data?.products ?? [];
}

export async function getProduct(
  slug: string,
): Promise<ProductResponse | null> {
  return apiFetch<ProductResponse>(`/catalogue/products/${encodeURIComponent(slug)}`, 30);
}

export async function getFeaturedProducts(limit = 4): Promise<ProductView[]> {
  const products = await getProducts();
  return products.filter((product) => product.featured).slice(0, limit);
}

export function relatedTo(product: ProductView, all: ProductView[], limit = 4): ProductView[] {
  return all
    .filter((item) => item.id !== product.id && item.category === product.category)
    .concat(all.filter((item) => item.id !== product.id && item.category !== product.category))
    .slice(0, limit);
}
