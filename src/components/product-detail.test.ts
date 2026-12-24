import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { products } from "@/lib/catalog";
import { StoreProvider } from "./store-provider";
import { ProductDetail } from "./product-detail";

it("opens a requested variant with its own photo and price instead of the first product photo", () => {
  const product = { ...products[0], variants: products[0].variants.map(v => ({ ...v, image: v.id === "arc-charcoal" ? "/images/phone.webp" : undefined })) };
  const html = renderToStaticMarkup(createElement(StoreProvider, null, createElement(ProductDetail, { product, initialVariant: "arc-charcoal" })));
  const mainImage = html.match(/<div class="product-main-image">([\s\S]*?)<\/div>/)?.[1];
  expect(mainImage).toContain("phone.webp");
  expect(mainImage).not.toContain("console.webp");
  expect(html).toContain("₹1,099.00");
  expect(html).toContain("Available");
});
