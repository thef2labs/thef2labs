import { products, type Product } from "./catalog";
import ownerCatalog from "./owner-catalog.json";

// Priced fallback galleries never create checkout stock when a DB listing is absent.
// Published database products supply current sellable variants, prices and stock.
export const realModels: Product[] = ownerCatalog.products.map(product => ({ ...product, inquiryOnly: true, variants: product.variants.map(variant => ({ ...variant, stock: 0 })) }));

export function withRealModels(published: Product[]): Product[] {
  const actual = published.filter(p => !products.some(sample => p.slug === sample.slug && p.name === `Sample - ${sample.name}`));
  const publishedSlugs = new Set(actual.map(p => p.slug));
  return [...realModels.filter(p => !publishedSlugs.has(p.slug)), ...actual];
}
