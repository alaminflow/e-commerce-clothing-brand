import type { MetadataRoute } from "next";
import { getProducts } from "@/lib/api";
import { journal } from "@/lib/content";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

const staticPaths = [
  "",
  "/shop",
  "/about",
  "/materials",
  "/journal",
  "/repairs",
  "/stockists",
  "/stores",
  "/shipping",
  "/returns",
  "/size-guide",
  "/contact",
  "/faq",
  "/care",
];

// Product and journal entries are added from data so a new piece is indexed
// without editing this file.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const products = await getProducts();

  return [
    ...staticPaths.map((path) => ({
      url: `${siteUrl}${path}`,
      changeFrequency: (path === "" ? "daily" : "weekly") as "daily" | "weekly",
      priority: path === "" ? 1 : 0.7,
    })),
    ...products.map((product) => ({
      url: `${siteUrl}/product/${product.slug}`,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
    ...journal.map((entry) => ({
      url: `${siteUrl}/journal/${entry.slug}`,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
  ];
}
