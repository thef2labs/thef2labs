import { isUuid } from "../checkout-rules";
import type { CatalogDraft } from "./operations-types";

export class OperationError extends Error { constructor(message: string, public status = 400) { super(message); } }
export function text(value: unknown, max: number, min = 0) { if (typeof value !== "string" || value.includes("\0") || value.trim().length < min || value.trim().length > max) throw new OperationError("Check the text fields and their length."); return value.trim(); }
export function integer(value: unknown, min: number, max: number) { if (typeof value !== "number" || !Number.isSafeInteger(value) || value < min || value > max) throw new OperationError("Check the amount, quantity or record version."); return value; }
export function uuid(value: unknown) { if (!isUuid(value)) throw new OperationError("Invalid record reference."); return value.toLowerCase(); }
export function object(value: unknown): Record<string, unknown> { if (!value || typeof value !== "object" || Array.isArray(value)) throw new OperationError("Invalid request fields."); return value as Record<string, unknown>; }
export function moneyInput(value: string) { if (!/^\d{1,7}(?:\.\d{1,2})?$/.test(value.trim())) throw new OperationError("Enter an INR amount with at most two decimal places."); const [whole, fraction = ""] = value.trim().split("."); return integer(Number(whole) * 100 + Number(fraction.padEnd(2, "0")), 0, 100000000); }
export const moneyField = (value: number | null) => value === null ? "" : (value / 100).toFixed(2);
export const label = (value: string) => value.replaceAll("_", " ").replaceAll(".", " · ");
export function safeTrackingUrl(value: unknown) {
  const input = text(value ?? "", 400); if (!input) return "";
  let url: URL; try { url = new URL(input); } catch { throw new OperationError("Enter a valid HTTPS tracking URL."); }
  if (url.protocol !== "https:" || url.username || url.password || /[\s\\\x00-\x1f]/.test(input)) throw new OperationError("Enter a valid HTTPS tracking URL without credentials.");
  return url.href;
}
export function safeAdminReturn(value: unknown, section: "orders" | "products") {
  const fallback = `/admin/${section}`;
  if (typeof value !== "string" || value.length > 1000 || /[\\\x00-\x1f]/.test(value)) return fallback;
  try { const url = new URL(value, "https://admin.invalid"); if (url.origin !== "https://admin.invalid" || url.pathname !== fallback) return fallback; const params = new URLSearchParams(); for (const key of ["page", "status", "payment", "fulfillment", "from", "to", "event", ...(section === "products" ? ["q"] : [])]) { const item = url.searchParams.get(key); if (item && item.length <= 120) params.set(key, item); } return fallback + (params.size ? `?${params}` : ""); } catch { return fallback; }
}
export function parseDraft(value: unknown): CatalogDraft {
  const d = object(value), specs = object(d.details);
  if (!Array.isArray(d.variants) || d.variants.length > 40 || !Array.isArray(d.assetIds) || d.assetIds.length > 12) throw new OperationError("Use at most 40 options and 12 images.");
  const assets = (values: unknown[]) => values.map(uuid);
  const variants = d.variants.map(value => { const v = object(value); if (!Array.isArray(v.assetIds) || v.assetIds.length > 12 || typeof v.active !== "boolean") throw new OperationError("Check option images and availability."); const color = text(v.color, 7); if (!/^#[0-9a-f]{6}$/i.test(color)) throw new OperationError("Use a six-digit color value."); const sku = text(v.sku, 80, 1).toUpperCase(); if (!/^[A-Z0-9][A-Z0-9_.-]*$/.test(sku)) throw new OperationError("Use letters, digits, dots, hyphens or underscores in a SKU."); return { id: uuid(v.id), sku, name: text(v.name, 80, 1), color, active: v.active, priceAdjustmentPaise: integer(v.priceAdjustmentPaise, 0, 100000000), assetIds: assets(v.assetIds) }; });
  const slug = text(d.slug, 80, 1); if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) throw new OperationError("Use a lowercase hyphenated URL slug.");
  return { name: text(d.name, 120, 1), slug, collectionId: uuid(d.collectionId), summary: text(d.summary ?? "", 300), description: text(d.description ?? "", 10000), pricePaise: integer(d.pricePaise, 1, 100000000), compareAtPaise: d.compareAtPaise === null ? null : integer(d.compareAtPaise, 1, 100000000), personalizationLimit: d.personalizationLimit === null ? null : integer(d.personalizationLimit, 1, 200), surchargePaise: integer(d.surchargePaise, 0, 100000000), details: { material: text(specs.material ?? "", 2000), dimensions: text(specs.dimensions ?? "", 2000), compatibility: text(specs.compatibility ?? "", 2000), contents: text(specs.contents ?? "", 2000), care: text(specs.care ?? "", 2000), ...(specs.development_sample === true ? { development_sample: true } : {}) }, variants, assetIds: assets(d.assetIds) };
}
