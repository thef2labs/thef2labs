import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { browseProducts, configuration, isSoldOut, products } from "./catalog";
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
  it("uses all fifteen supplied images and groups them into seven galleries", () => {
    expect(realModels.map(p => p.images.length)).toEqual([4, 2, 2, 3, 2, 1, 1]);
    for (const src of realModels.flatMap(p => p.images)) expect(existsSync(`public${src}`)).toBe(true);
    expect(new Set(realModels.flatMap(p => p.images)).size).toBe(15);
    expect(browseProducts("home", "newest", "", realModels).map(p => p.slug)).toEqual(["curious-cat-figure", "fluted-glow-lamp", "monkey-banana-hanger", "twist-table-lamp"]);
  });
  it("keeps unknown prices after priced items in both price sorts", () => {
    for (const sort of ["price-asc", "price-desc"]) expect(browseProducts(undefined, sort, "", [...realModels, products[0]])[0]).toBe(products[0]);
  });
});
