import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { browseProducts, configuration, isSoldOut, minimumPrice, products, selectProductVariant } from "./catalog";
import ownerCatalog from "./owner-catalog.json";
import { addLine, priceLine, restoreCart } from "./cart";
import { realModels, withRealModels } from "./real-models";

describe("owner model showcase", () => {
  it("replaces only the known sample seeds and preserves actual published records", () => {
    const seeded = products.map(p => ({ ...p, name: `Sample - ${p.name}` }));
    const published = { ...products[0], id: "actual-published", name: "Studio Console Stand" };
    const catalog = withRealModels([...seeded, published]);
    expect(catalog).toHaveLength(realModels.length + 1);
    expect(catalog).toContain(published);
    expect(catalog.some(p => p.name.startsWith("Sample - "))).toBe(false);
  });
  it("allows a published, priced product with the same slug to replace its inquiry listing", () => {
    const published = { ...products[0], slug: realModels[0].slug };
    const catalog = withRealModels([published]);
    expect(catalog.filter(p => p.slug === published.slug)).toEqual([published]);
  });
  it("cannot be added, restored or priced as a free cart item, including allowUnavailable", () => {
    for (const model of realModels) {
      const line = { slug: model.slug, variantId: "forged", text: "", quantity: 1 };
      expect(() => configuration(model, line.variantId, "", 1, true)).toThrow("Request a price");
      expect(() => addLine([], line, realModels)).toThrow("Request a price");
      expect(() => priceLine(line, realModels)).toThrow("Request a price");
      expect(restoreCart(JSON.stringify([line]), realModels).lines).toEqual([]);
      expect(isSoldOut(model)).toBe(false);
    }
  });
  it("uses all nineteen supplied images in eight galleries", () => {
    expect(realModels.map(p => p.images.length)).toEqual([4, 2, 2, 3, 2, 1, 1, 4]);
    for (const src of realModels.flatMap(p => p.images)) expect(existsSync(`public${src}`)).toBe(true);
    expect(new Set(realModels.flatMap(p => p.images)).size).toBe(19);
    expect(browseProducts("home", "newest", "", realModels).map(p => p.slug)).toEqual(["curious-cat-figure", "fluted-glow-lamp", "monkey-banana-hanger", "twist-table-lamp"]);
  });
  it("shows the approved prices and keeps genuinely unknown prices last", () => {
    const expected = [99900, 19900, 9900, 99900, 9900, 149900, 149900, 19900];
    expect(realModels.map(minimumPrice)).toEqual(expected);
    const unknown = { ...realModels[0], id: "unknown", slug: "unknown", price: 0, variants: [] };
    for (const sort of ["price-asc", "price-desc"]) expect(browseProducts(undefined, sort, "", [...realModels, unknown]).at(-1)).toBe(unknown);
    expect(browseProducts(undefined, "price-asc", "", realModels)[0].price).toBe(9900);
    expect(browseProducts(undefined, "price-desc", "", realModels)[0].price).toBe(149900);
  });
  it("records a white single and mixed pack of four at their exact prices with approved opening stock", () => {
    const helmet = ownerCatalog.products.find(p => p.slug === "helmet-holder")!;
    expect(helmet.variants.map(v => [v.name, helmet.price + v.adjustment])).toEqual([["White (single)", 19900], ["Mixed pack of 4", 24900]]);
    expect(ownerCatalog.products.flatMap(p => p.variants).every(v => v.stock === 20)).toBe(true);
    expect(ownerCatalog.products.flatMap(p => p.variants).every(v => /^[0-9a-f-]{36}$/.test(v.id))).toBe(true);
    expect(realModels.flatMap(p => p.variants).every(v => v.stock === 0)).toBe(true);
  });
  it("defaults to the white helmet price even if database option order differs, and preserves an explicit pack selection", () => {
    const helmet = ownerCatalog.products.find(p => p.slug === "helmet-holder")!;
    const reversed = { ...helmet, variants: [...helmet.variants].reverse() };
    expect(selectProductVariant(reversed).name).toBe("White (single)");
    expect(selectProductVariant(reversed, helmet.variants[1].id).name).toBe("Mixed pack of 4");
  });
});
