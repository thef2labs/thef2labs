import "server-only";
import { cache } from "react";
import { connection } from "next/server";
import { cacheLife, cacheTag } from "next/cache";
import { categories, products, type Product } from "./catalog";
import { readEnvironment } from "./environment";
import { createPublicCatalogClient } from "./supabase/public";
import { withRealModels } from "./real-models";

export const loadCatalog = cache(async (): Promise<Product[]> => {
  if (readEnvironment().mode === "fixture") return products;
  await connection();
  const rows = await createPublicCatalogClient().select<{ product: Product }>("storefront_catalog", { select: "product" });
  return withRealModels(rows.map(({ product }) => {
    if (!product || !Array.isArray(product.variants) || !product.variants.length || !Number.isSafeInteger(product.price) || product.price < 1) throw new Error("Catalog data is unavailable. Please retry.");
    const images = product.images.filter(path => /^(?:\/images\/[a-zA-Z0-9/_-]+\.(?:png|webp|jpe?g)|\/media\/catalog\/[0-9a-f-]{36}\.webp)$/.test(path));
    return { ...product, inquiryOnly: false, images: images.length ? images : ["/images/unavailable.svg"] };
  }));
});
export async function loadCollections(): Promise<{ slug: string; name: string; description?: string }[]> {
  "use cache";
  // Public collection labels can be prefetched without awaiting another live
  // database request on every navigation. Prices, stock and sessions stay live.
  cacheLife({ stale: 300, revalidate: 60, expire: 3600 });
  cacheTag("storefront-collections");
  if (readEnvironment().mode === "fixture") return categories;
  return createPublicCatalogClient().select("storefront_collections", { select: "slug,name,description", order: "display_order.asc,name.asc" });
}
