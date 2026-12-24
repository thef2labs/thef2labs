import { describe, expect, it, vi } from "vitest";
import { createSupabaseRestClient } from "./rest";

describe("Supabase API key transport", () => {
  it.each(["sb_publishable_test", "sb_secret_test"])("sends %s as an API key without impersonating a user JWT", async apiKey => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(Response.json([{ id: "product-1" }]));
    const client = createSupabaseRestClient("https://dev-f2.supabase.co", apiKey, fetcher);

    expect(await client.select("products", { is_active: "eq.true" })).toEqual([{ id: "product-1" }]);
    const [url, options] = fetcher.mock.calls[0];
    expect(String(url)).toBe("https://dev-f2.supabase.co/rest/v1/products?is_active=eq.true");
    const headers = new Headers(options?.headers);
    expect(headers.get("apikey")).toBe(apiKey);
    expect(headers.has("authorization")).toBe(false);
    expect(options?.cache).toBe("no-store");
  });
});
