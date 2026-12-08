import { Router } from "express";
import type { ProductView, ReviewView } from "@rime/shared";
import { CATEGORIES, effectivePrice, isOnSale, LOW_STOCK_THRESHOLD } from "@rime/shared";
import { getDatabase } from "../db";
import { sendError } from "../http";
import { getCache } from "../cache";

/**
 * Public catalogue reads. Nothing here mutates data, so the same routes serve
 * the shop, search and each product page.
 *
 * The product list is cached briefly; it is invalidated whenever an admin
 * changes a product.
 */

export const CATALOGUE_CACHE_KEY = "catalogue:published";
export const CATALOGUE_CACHE_TTL = 30;

type Row = Record<string, unknown>;

export const catalogueRouter: Router = Router();

function toProductView(row: Row, variants: Row[], rating: { average: number; count: number }): ProductView {
  const priceCents = Number(row.price_cents);
  const salePriceCents = row.sale_price_cents == null ? null : Number(row.sale_price_cents);
  const saleEndsAt = row.sale_ends_at == null ? null : String(row.sale_ends_at);
  const onSale = isOnSale(priceCents, salePriceCents, saleEndsAt);

  return {
    id: String(row.id),
    slug: String(row.slug),
    name: String(row.name),
    summary: String(row.summary),
    description: String(row.description),
    category: String(row.category) as ProductView["category"],
    color: String(row.color),
    image: String(row.image),
    alt: String(row.alt),
    priceCents,
    salePriceCents,
    saleEndsAt,
    effectivePriceCents: effectivePrice(priceCents, salePriceCents, saleEndsAt),
    onSale,
    featured: Boolean(row.featured),
    variants: variants.map((variant) => {
      const stock = Number(variant.stock);
      return {
        id: String(variant.id),
        size: String(variant.size),
        sku: String(variant.sku),
        stock,
        inStock: stock > 0,
        lowStock: stock > 0 && stock <= LOW_STOCK_THRESHOLD,
      };
    }),
    rating,
  };
}

async function loadProducts(slugs?: string[]): Promise<ProductView[]> {
  const db = await getDatabase();
  const products = await db.execute(
    slugs && slugs.length > 0
      ? `select * from products where status = 'published' and slug = any($1::text[]) order by name`
      : `select * from products where status = 'published' order by name`,
    slugs && slugs.length > 0 ? [slugs] : [],
  );

  if (products.length === 0) return [];

  const ids = products.map((product) => String(product.id));
  const variants = await db.execute(
    `select * from product_variants where product_id = any($1::uuid[]) order by size`,
    [ids],
  );
  const ratings = await db.execute(
    `select product_id, avg(rating)::float as average, count(*)::int as count
       from reviews where status = 'approved' and product_id = any($1::uuid[])
      group by product_id`,
    [ids],
  );

  const variantMap = new Map<string, Row[]>();
  for (const variant of variants) {
    const key = String(variant.product_id);
    variantMap.set(key, [...(variantMap.get(key) ?? []), variant]);
  }
  const ratingMap = new Map<string, { average: number; count: number }>();
  for (const rating of ratings) {
    ratingMap.set(String(rating.product_id), {
      average: Math.round(Number(rating.average) * 10) / 10,
      count: Number(rating.count),
    });
  }

  return products.map((product) =>
    toProductView(
      product,
      variantMap.get(String(product.id)) ?? [],
      ratingMap.get(String(product.id)) ?? { average: 0, count: 0 },
    ),
  );
}

catalogueRouter.get("/products", async (request, response) => {
  const category = typeof request.query.category === "string" ? request.query.category : null;
  const search = typeof request.query.q === "string" ? request.query.q.trim() : "";
  const sizes = typeof request.query.size === "string" ? request.query.size.split(",") : [];
  const minPrice = Number(request.query.minPrice ?? NaN);
  const maxPrice = Number(request.query.maxPrice ?? NaN);

  let list = await loadProducts();

  if (category && CATEGORIES.includes(category as never)) {
    list = list.filter((product) => product.category === category);
  }

  if (search) {
    const needle = search.toLowerCase();
    list = list.filter((product) =>
      `${product.name} ${product.category} ${product.color} ${product.summary}`
        .toLowerCase()
        .includes(needle),
    );
  }

  if (sizes.length > 0) {
    list = list.filter((product) =>
      product.variants.some((variant) => sizes.includes(variant.size) && variant.inStock),
    );
  }

  if (Number.isFinite(minPrice)) {
    list = list.filter((product) => product.effectivePriceCents >= minPrice);
  }
  if (Number.isFinite(maxPrice)) {
    list = list.filter((product) => product.effectivePriceCents <= maxPrice);
  }

  response.json({ products: list, total: list.length });
});

catalogueRouter.get("/products/:slug", async (request, response) => {
  const [product] = await loadProducts([request.params.slug]);
  if (!product) return sendError(response, 404, "That piece is not available.");

  const db = await getDatabase();
  const rows = await db.execute(
    `select r.id, r.product_id, r.rating, r.body, r.created_at,
            u.first_name, u.last_name
       from reviews r
       join users u on u.id = r.user_id
      where r.product_id = $1 and r.status = 'approved'
      order by r.created_at desc
      limit 50`,
    [product.id],
  );

  const reviews: ReviewView[] = rows.map((row) => ({
    id: String(row.id),
    productId: String(row.product_id),
    rating: Number(row.rating),
    body: String(row.body),
    author: displayName(row.first_name, row.last_name),
    createdAt: String(row.created_at),
  }));

  const related = (await loadProducts()).filter(
    (item) => item.id !== product.id && item.category === product.category,
  );

  response.json({ product, reviews, related: related.slice(0, 4) });
});

/** First name plus a last initial, so no surname or email is ever published. */
export function displayName(first: unknown, last: unknown): string {
  const firstName = typeof first === "string" && first.trim() ? first.trim() : null;
  const lastName = typeof last === "string" && last.trim() ? last.trim() : null;
  if (firstName && lastName) return `${firstName} ${lastName[0].toUpperCase()}.`;
  if (firstName) return firstName;
  return "Verified buyer";
}

/** Clears the cached catalogue after an admin write. */
export async function invalidateCatalogue() {
  await getCache().delete(CATALOGUE_CACHE_KEY);
}
