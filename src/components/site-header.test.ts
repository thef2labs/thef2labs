import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { SiteHeader } from "./site-header";
import { StoreProvider } from "./store-provider";
vi.mock("next/navigation", () => ({ usePathname: () => "/about" }));
describe("F2 Labs header", () => {
  it("names utility controls and indicates the current route", () => {
    const markup = renderToStaticMarkup(createElement(StoreProvider, null, createElement(SiteHeader)));
    expect(markup).toContain('aria-label="F2 Labs home"');
    expect(markup).toContain('aria-label="Toggle navigation"');
    expect(markup).toContain('aria-label="Search"');
    expect(markup.match(/<a[^>]*aria-label="Account"[^>]*>/)?.[0]).toContain('href="/account"');
    expect(markup).toContain('aria-label="Cart, 0 items"');
    expect(markup).toContain('aria-current="page"');
    expect(markup).not.toContain("Layerline");
  });
});
