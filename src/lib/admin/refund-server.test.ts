import { beforeEach, expect, it, vi } from "vitest";
const fake = vi.hoisted(() => ({ rpc: vi.fn(), create: vi.fn(), fetch: vi.fn(), list: vi.fn(), intent: {} as Record<string, unknown>, claimed: false, mode: "test", orderMode: "test" }));
vi.mock("server-only", () => ({}));
vi.mock("../environment", () => ({ readEnvironment: () => ({ mode: "connected", payment: fake.mode }) }));
vi.mock("./operations-server", () => ({ adminData: (result: { data: unknown; error?: unknown }) => { if (result.error) throw Error("Rejected evidence"); return result.data; } }));
vi.mock("../supabase/server", () => ({ createSupabaseAdminClient: () => ({ rpc: fake.rpc, from: (table: string) => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: table === "orders" ? { provider_payment_id: "pay_Test", payment_mode: fake.orderMode } : { ...fake.intent }, error: null }) }) }) }) }) }));
vi.mock("../razorpay-server", () => ({ razorpay: { createRefund: fake.create, refund: fake.fetch, refunds: fake.list } }));
import { dispatchRefund, reconcileRefund } from "./refund-server";
const remote = { id: "rfnd_Test", payment_id: "pay_Test", amount: 4000, currency: "INR", receipt: "f2r_test", status: "processed" };
beforeEach(() => {
  vi.resetAllMocks(); fake.claimed = false; fake.mode = "test"; fake.orderMode = "test";
  fake.intent = { id: "intent", order_id: "order", amount_paise: 4000, receipt: "f2r_test", state: "requested", provider_refund_id: null, paymentId: "pay_Test", paymentMode: "test" };
  fake.rpc.mockImplementation(async (name: string) => {
    if (name === "claim_refund_intent_for_mode") { if (fake.claimed || fake.mode !== fake.orderMode) return { data: null }; fake.claimed = true; fake.intent.state = "dispatching"; return { data: { ...fake.intent } }; }
    if (name === "mark_refund_uncertain") fake.intent.state = "uncertain";
    return { data: null };
  });
});
it("does not create a replacement after a lost response, and reconciles the original receipt", async () => {
  fake.create.mockRejectedValue(Error("Lost response after possible provider acceptance"));
  await dispatchRefund("intent"); await dispatchRefund("intent");
  expect(fake.create).toHaveBeenCalledTimes(1);
  expect(fake.intent.state).toBe("uncertain");
  expect(fake.rpc).not.toHaveBeenCalledWith("record_verified_refund", expect.anything());
  fake.list.mockResolvedValue([remote]); await reconcileRefund("intent");
  expect(fake.create).toHaveBeenCalledTimes(1);
  expect(fake.rpc).toHaveBeenCalledWith("record_verified_refund", expect.objectContaining({ provider_id: "rfnd_Test", receipt: "f2r_test", status: "processed" }));
});
it("fetches current provider evidence before recording a create response", async () => {
  fake.create.mockResolvedValue(remote); fake.fetch.mockRejectedValue(Error("Provider lookup unavailable"));
  await dispatchRefund("intent");
  expect(fake.intent.state).toBe("uncertain");
  expect(fake.rpc).not.toHaveBeenCalledWith("record_verified_refund", expect.anything());
});
it("keeps an ambiguous receipt uncertain without sending another refund", async () => {
  fake.intent.state = "uncertain"; fake.list.mockResolvedValue([remote, { ...remote, id: "rfnd_Other" }]);
  await reconcileRefund("intent");
  expect(fake.create).not.toHaveBeenCalled();
  expect(fake.rpc).not.toHaveBeenCalledWith("record_verified_refund", expect.anything());
});
it("records pending provider evidence without presenting it as processed", async () => {
  fake.create.mockResolvedValue(remote); fake.fetch.mockResolvedValue({ ...remote, status: "pending" });
  await dispatchRefund("intent");
  expect(fake.rpc).toHaveBeenCalledWith("record_verified_refund", expect.objectContaining({ status: "pending" }));
});
it("dispatches live refunds with live-scoped claims and fetches completion evidence", async () => {
  fake.mode = "live"; fake.orderMode = "live"; fake.intent.paymentMode = "live";
  fake.create.mockResolvedValue(remote); fake.fetch.mockResolvedValue(remote);
  await dispatchRefund("intent");
  expect(fake.rpc).toHaveBeenCalledWith("claim_refund_intent_for_mode", { refund_ref: "intent", active_payment_mode: "live" });
  expect(fake.rpc).toHaveBeenCalledWith("record_verified_refund", expect.objectContaining({ status: "processed" }));
});
it("does not dispatch or reconcile another payment mode's refund", async () => {
  fake.mode = "live";
  await dispatchRefund("intent"); await reconcileRefund("intent");
  expect(fake.intent.state).toBe("requested");
  expect(fake.create).not.toHaveBeenCalled(); expect(fake.fetch).not.toHaveBeenCalled(); expect(fake.list).not.toHaveBeenCalled();
});
