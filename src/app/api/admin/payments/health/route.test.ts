import { beforeEach, expect, it, vi } from "vitest";
import { PaymentProviderError } from "@/lib/payment-diagnostics";
const fake = vi.hoisted(() => ({ requireStaff: vi.fn(), check: vi.fn(), payment: "live" }));
vi.mock("@/lib/admin/operations-server", () => ({
  requireStaff: fake.requireStaff,
  adminReply: (body: object, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } }),
  adminFailure: () => Response.json({ error: "Access denied" }, { status: 403 }),
}));
vi.mock("@/lib/environment", () => ({ readEnvironment: () => ({ payment: fake.payment }) }));
vi.mock("@/lib/razorpay-server", () => ({ razorpay: { checkConnection: fake.check } }));
import { GET } from "./route";
beforeEach(() => { vi.clearAllMocks(); fake.payment = "live"; fake.requireStaff.mockResolvedValue({}); fake.check.mockResolvedValue(undefined); });

it("requires Owner/MFA authorization before touching the payment provider", async () => {
  fake.requireStaff.mockRejectedValue(new Error("unauthorized"));
  expect((await GET()).status).toBe(403);
  expect(fake.check).not.toHaveBeenCalled();
  expect(fake.requireStaff).toHaveBeenCalledWith(undefined, ["owner"]);
});
it("returns only a private credential-check result without creating a payment", async () => {
  const response = await GET();
  expect(response.status).toBe(200);
  expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  expect(await response.json()).toMatchObject({ ok: true, mode: "live" });
  expect(fake.check).toHaveBeenCalledOnce();
});
it("distinguishes rejected credentials without exposing error text or secrets", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    fake.check.mockRejectedValue(new PaymentProviderError(401, "authentication"));
    const response = await GET(), body = await response.json();
    expect(response.status).toBe(503);
    expect(body).toMatchObject({ ok: false, category: "authentication", providerStatus: 401 });
    expect(body).not.toHaveProperty("secret"); expect(body).not.toHaveProperty("keyId");
  } finally { log.mockRestore(); }
});
it("does not query Razorpay when payments are disabled", async () => {
  fake.payment = "disabled";
  expect((await GET()).status).toBe(409); expect(fake.check).not.toHaveBeenCalled();
});
