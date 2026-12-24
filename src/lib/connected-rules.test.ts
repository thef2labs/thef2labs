import { describe, expect, it } from "vitest";
import { localAccountRedirects, safeReturnPath, sameOrigin } from "./auth-rules";
import { parseSubmission } from "./form-rules";
import { validateAddress } from "./account-rules";
import { priceLine, restoreCart } from "./cart";
import { products } from "./catalog";

describe("authentication boundaries", () => {
  it("keeps local account navigation on the cookie's canonical host", () => {
    const redirects = localAccountRedirects("http://127.0.0.1:3100", true);
    expect(redirects.map(rule => rule.source)).toEqual(["/account/:path*", "/admin/:path*", "/checkout/:path*"]);
    expect(redirects[0]).toMatchObject({ has: [{ type: "host", value: "localhost" }], destination: "http://127.0.0.1:3100/account/:path*", permanent: false });
    expect(localAccountRedirects("http://localhost:3100", true)[0].has[0].value).toBe("127\\.0\\.0\\.1");
    expect(localAccountRedirects("http://127.0.0.1:3100", false)).toEqual([]);
  });
  it.each(["https://example.com", "http://user:pass@localhost:3100", "http://localhost:3100/account", "http://localhost:3100?next=other", "invalid", undefined])("does not create alias redirects for invalid or nonlocal origins %s", origin => expect(localAccountRedirects(origin, true)).toEqual([]));
  it.each([undefined, "https://evil.example", "//evil.example", "/\\evil.example", "/admin/../account", "/collections/../admin", "/account?returnTo=https://evil.example", "/account%0a", "javascript:alert(1)"])("returns shoppers to collections for a missing or untrusted return path %s", value => expect(safeReturnPath(value)).toBe("/collections"));
  it.each(["/collections", "/collections/gaming", "/checkout", "/admin", "/admin/inquiries", "/account", "/account/security", "/account/orders/order-123", "/account/addresses"])("keeps intended internal return path %s", value => expect(safeReturnPath(value)).toBe(value));
  it("requires a matching Origin and rejects cross-site writes", () => {
    expect(sameOrigin(new Request("https://store.example/api/account/profile", { headers: { Origin: "https://evil.example" } }))).toBe(false);
    expect(sameOrigin(new Request("https://store.example/api/account/profile", { headers: { Origin: "https://store.example" } }))).toBe(true);
    expect(sameOrigin(new Request("https://store.example/api/account/profile"))).toBe(false);
    expect(sameOrigin(new Request("http://localhost:3000/api/account/profile", { headers: { Origin: "https://store.example" } }), "https://store.example")).toBe(true);
    expect(sameOrigin(new Request("http://localhost:3000/api/account/profile", { headers: { Origin: "https://evil.example" } }), "https://store.example")).toBe(false);
  });
});
describe("connected form validation", () => {
  const bulk = { type: "bulk", name: "Sample", email: " SAMPLE@EXAMPLE.COM ", message: "Sample brief", company: "Studio", useCase: "Corporate gifting", quantity: "12", neededBy: "2027-01-01" };
  it("normalizes the brief and email before hashing/persistence", () => expect(parseSubmission(bulk, "2026-12-22")).toMatchObject({ email: "sample@example.com", quantity: 12, inquiry_type: "bulk_order" }));
  it.each([0, -1, 1.5, true, [1], {}, "1e2", "", 100001])("rejects malformed quantity %j", quantity => expect(() => parseSubmission({ ...bulk, quantity }, "2026-12-22")).toThrow());
  it.each(["2026-02-30", "2026-12-21", "invalid"])("rejects invalid or past date %s", neededBy => expect(() => parseSubmission({ ...bulk, neededBy }, "2026-12-22")).toThrow());
  it("rejects filled honeypots, oversized messages and missing consent", () => {
    expect(() => parseSubmission({ ...bulk, website: "bot" })).toThrow();
    expect(() => parseSubmission({ ...bulk, message: "x".repeat(5001) })).toThrow();
    expect(() => parseSubmission({ type: "newsletter", email: "sample@example.com", consent: false })).toThrow();
  });
});
describe("connected cart and addresses", () => {
  it("uses supplied database pricing instead of fixture pricing and never restores fixture-only products into an empty catalog", () => {
    const connected = [{ ...products[0], price: 199900 }];
    const line = { slug: products[0].slug, variantId: products[0].variants[0].id, text: "", quantity: 1 };
    expect(priceLine(line, connected).price).toBe(199900);
    expect(restoreCart(JSON.stringify([line]), []).lines).toEqual([]);
  });
  it("rejects malformed Indian delivery data", () => {
    expect(() => validateAddress({ recipient_name: "Sample", phone: "123", address_line_1: "Street", city: "City", region: "State", postal_code: "000000" })).toThrow();
  });
});
