import { createHmac } from "node:crypto";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
const fake = vi.hoisted(() => ({ mode: "live", rpc: vi.fn(), jobs: vi.fn(), after: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ after: fake.after }));
vi.mock("@/lib/environment", () => ({ readEnvironment: () => ({ mode: "connected", payment: fake.mode }) }));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseAdminClient: () => ({ rpc: fake.rpc }) }));
vi.mock("@/lib/checkout-service", () => ({ processPaymentJobs: fake.jobs }));
vi.mock("@/lib/checkout-http", () => ({ checkoutReply: (body: object, status = 200) => Response.json(body, { status }) }));
import { POST } from "./route";
const secret = "synthetic-webhook-secret";
const body = JSON.stringify({ event: "payment.captured", payload: { payment: { entity: { id: "pay_Synthetic", order_id: "order_Synthetic" } } } });
function request(raw = body, signature = createHmac("sha256", secret).update(raw).digest("hex")) {
  return new Request("https://example.invalid/api/payments/razorpay/webhook", { method: "POST", body: raw, headers: { "x-razorpay-signature": signature, "x-razorpay-event-id": "evt_Synthetic" } });
}
beforeEach(() => { vi.clearAllMocks(); fake.mode = "live"; vi.stubEnv("RAZORPAY_WEBHOOK_SECRET", secret); fake.rpc.mockResolvedValue({ data: "accepted", error: null }); });
afterEach(() => vi.unstubAllEnvs());
it.each(["test", "live"])("durably records signed %s events before acknowledging and scopes their mode", async mode => {
  fake.mode = mode;
  expect((await POST(request())).status).toBe(200);
  expect(fake.rpc).toHaveBeenCalledWith("enqueue_checkout_webhook_for_mode", expect.objectContaining({ active_payment_mode: mode, event_ref: "evt_Synthetic", provider_order_ref: "order_Synthetic" }));
  expect(fake.after).toHaveBeenCalledTimes(1);
  expect(fake.jobs).not.toHaveBeenCalled();
});
it("rejects altered raw bytes before writing anything", async () => {
  const signature = createHmac("sha256", secret).update(body).digest("hex");
  expect((await POST(request(body + " ", signature))).status).toBe(400);
  expect(fake.rpc).not.toHaveBeenCalled();
});
it("returns retryable failure if durable storage fails", async () => {
  fake.rpc.mockResolvedValue({ data: null, error: { message: "synthetic outage" } });
  expect((await POST(request())).status).toBe(503);
  expect(fake.after).not.toHaveBeenCalled();
});
it("rejects conflicting duplicate event bodies", async () => {
  fake.rpc.mockResolvedValue({ data: "conflict", error: null });
  expect((await POST(request())).status).toBe(409);
});
it("rejects events when payment processing is disabled", async () => {
  fake.mode = "disabled";
  expect((await POST(request())).status).toBe(503);
  expect(fake.rpc).not.toHaveBeenCalled();
});
