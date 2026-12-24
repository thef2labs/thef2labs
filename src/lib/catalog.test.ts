import { describe, expect, it } from "vitest";
import { browseProducts, configuration, productGallery, products, selectProductVariant } from "./catalog";
import { addLine, restoreCart, priceLine, validateCart } from "./cart";
const product = products[0];
describe("catalog and configurations", () => {
  it("charges personalization per unit and trims whitespace", () => { expect(configuration(product, "arc-orange", " GAMER01 ", 2)).toMatchObject({ price: 129900, total: 259800, personalization: "GAMER01" }); expect(configuration(product, "arc-orange", "  ", 2).total).toBe(199800); });
  it("rejects invalid options, long text, fractions, and sold-out choices", () => { expect(() => configuration(product, "bad", "", 1)).toThrow(); expect(() => configuration(product, "arc-orange", "1234567890123", 1)).toThrow("12 characters"); expect(() => configuration(product, "arc-orange", "", 1.5)).toThrow(); expect(() => configuration(products[3], "glow-orange", "", 1)).toThrow("sold out"); });
  it("sorts consistently and matches case-insensitive names and summaries", () => { const sorted = browseProducts(undefined, "price-asc"); expect(sorted[0].slug).toBe("tilt-phone-stand"); expect(browseProducts(undefined, "newest", "HEADSPACE").map(p => p.id)).toEqual(["loop"]); expect(browseProducts("workspace")).toEqual([]); });
  it("defaults to available stock while preserving an explicitly requested sold-out color", () => {
    const changed = { ...product, variants: product.variants.map((v, i) => ({ ...v, stock: i === 0 ? 0 : 3 })) };
    expect(selectProductVariant(changed).id).toBe("arc-stone");
    expect(selectProductVariant(changed, "missing").id).toBe("arc-stone");
    expect(selectProductVariant(changed, "arc-orange").stock).toBe(0);
  });
  it("includes distinct variant photos even when they are absent from the main gallery", () => {
    const changed = { ...product, variants: product.variants.map(v => ({ ...v, image: "/images/phone.webp" })) };
    expect(productGallery(changed)).toEqual([...product.images, "/images/phone.webp"]);
    expect(productGallery({ ...changed, images: [...product.images, "/images/phone.webp"] })).toHaveLength(3);
    expect(productGallery({ ...product, images: [] })).toEqual(["/images/unavailable.svg"]);
  });
});
describe("cart integrity", () => {
  const line = { slug: product.slug, variantId: "arc-orange", text: " GAMER01 ", quantity: 1 };
  it("merges only identical normalized configurations", () => { let lines = addLine([], line); lines = addLine(lines, { ...line, text: "GAMER01" }); lines = addLine(lines, { ...line, text: "OTHER" }); expect(lines.map(l => l.quantity)).toEqual([2, 1]); expect(priceLine(lines[0]).total).toBe(259800); });
  it("rejects excess quantities after merging", () => expect(() => addLine([{ ...line, quantity: 12 }], line)).toThrow("quantity"));
  it("retains a last-unit held cart for order resumption while rejecting new stock claims", () => {
    const held = [{ ...product, variants: product.variants.map(v => ({ ...v, stock: 0 })) }];
    const restored = restoreCart(JSON.stringify([line]), held);
    expect(restored.lines).toHaveLength(1);
    expect(restored.notice).toContain("order history");
    expect(priceLine(restored.lines[0], held).available).toBe(false);
    expect(() => validateCart(restored.lines, held)).toThrow();
    expect(() => addLine(restored.lines, line, held)).toThrow();
    expect(() => priceLine({ ...line, quantity: 100 }, held)).toThrow();
  });
  it("enforces total variant stock across different personalized lines", () => expect(() => addLine([{ ...line, quantity: 12 }], { ...line, text: "OTHER" })).toThrow("across all personalizations"));
  it("restores safely and removes unavailable or malformed entries", () => { const restored = restoreCart(JSON.stringify([line, { ...line, variantId: "missing" }, { malicious: true }])); expect(restored.lines).toHaveLength(1); expect(restored.notice).toContain("removed"); expect(restoreCart("not json").lines).toEqual([]); expect(restoreCart(JSON.stringify([{ ...line, quantity: -1 }])).lines).toEqual([]); });
});
