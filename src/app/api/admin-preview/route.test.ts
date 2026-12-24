import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DELETE, GET, POST } from "./route";
import { GET as readiness } from "../ready/route";

const origin = "http://localhost:3100";
const request = (query = "", options: RequestInit = {}) => new Request(`${origin}/api/admin-preview${query}`, options);
beforeEach(() => { vi.stubEnv("APP_ENV", "local"); vi.stubEnv("APP_ORIGIN", origin); vi.stubEnv("STOREFRONT_MODE", "fixture"); vi.stubEnv("PAYMENT_MODE", "disabled"); vi.stubEnv("PURCHASES_ENABLED", "false"); });
afterEach(() => vi.unstubAllEnvs());
describe("fixture admin API boundary", () => {
  it("isolates browser samples and sets private, non-indexed response headers", async () => {
    const first = await GET(request("?view=inventory"));
    const cookie = first.headers.get("set-cookie")!.split(";")[0];
    expect(first.headers.get("cache-control")).toContain("no-store");
    expect(first.headers.get("x-robots-tag")).toContain("noindex");
    const stock = (await first.json()).items[0];
    const change = await POST(request("?role=owner", { method: "POST", headers: { Origin: origin, "Content-Type": "application/json", Cookie: cookie }, body: JSON.stringify({ action: "inventory.adjust", id: stock.id, version: stock.version, delta: 2, reason: "Sample count correction" }) }));
    expect(change.status).toBe(200);
    const same = await GET(request("?view=inventory", { headers: { Cookie: cookie } }));
    const fresh = await GET(request("?view=inventory"));
    expect((await same.json()).ledger).toHaveLength(1);
    expect((await fresh.json()).ledger).toHaveLength(0);
    const reset = await DELETE(request("", { method: "DELETE", headers: { Origin: origin, Cookie: cookie } }));
    expect(reset.status).toBe(200);
    expect(reset.headers.get("set-cookie")).toContain("Max-Age=0");
  });
  it("denies direct support access to catalog, settings and aggregates", async () => {
    for (const view of ["products", "inventory", "audit", "staff", "settings"]) expect((await GET(request(`?role=support&view=${view}`))).status).toBe(403);
    const overview = await GET(request("?role=support"));
    expect((await overview.json()).metrics).toBeNull();
    const mutation = await POST(request("?role=support", { method: "POST", headers: { Origin: origin, "Content-Type": "application/json" }, body: JSON.stringify({ action: "product.save", id: "arc", version: 1 }) }));
    expect(mutation.status).toBe(403);
  });
  it("rejects forged origins, invalid JSON and unsupported operations", async () => {
    expect((await POST(request("", { method: "POST", headers: { Origin: "https://other.example", "Content-Type": "application/json" }, body: "{}" }))).status).toBe(403);
    expect((await POST(request("", { method: "POST", headers: { Origin: origin, "Content-Type": "application/json" }, body: "bad" }))).status).toBe(400);
    expect((await POST(request("", { method: "POST", headers: { Origin: origin, "Content-Type": "application/json" }, body: '{"action":"refund.create"}' }))).status).toBe(400);
    expect((await POST(request("", { method: "POST", headers: { Origin: origin, "Content-Type": "application/json" }, body: " ".repeat(16385) }))).status).toBe(413);
    expect((await DELETE(request("", { method: "DELETE" }))).status).toBe(403);
  });
  it("fails closed in production and never returns sample records", async () => {
    vi.stubEnv("APP_ENV", "production");
    const response = await GET(request("?view=orders"));
    expect(response.status).toBe(503);
    expect(await response.text()).not.toContain("F2-S");
  });
  it("distinguishes a listening server from commerce readiness without exposing diagnostics", async () => {
    const response = readiness(new Request(`${origin}/api/ready`));
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ version: 1, status: "not_ready" });
  });
});
