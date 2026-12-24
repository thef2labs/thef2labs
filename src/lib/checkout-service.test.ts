import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createHmac } from "node:crypto";
const fake = vi.hoisted(() => ({ rpc: vi.fn(), environment: { application: "local", mode: "connected", payment: "test", purchasesEnabled: true }, order: {} as Record<string, unknown>, createOrder: vi.fn(), remoteOrder: vi.fn(), remotePayment: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("./environment", () => ({ readEnvironment: () => fake.environment }));
vi.mock("./supabase/server", () => ({ createSupabaseAdminClient: () => ({ rpc: fake.rpc, from: () => ({ select: () => ({ eq: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { ...fake.order }, error: null }) }) }) }) }) }) }));
vi.mock("./razorpay-server", () => ({ razorpay: { createOrder: fake.createOrder, order: fake.remoteOrder, payment: fake.remotePayment } }));
import { orderStatus, processPaymentJobs, refreshOrder, startCheckout, verifyCheckout } from "./checkout-service";

const body = { cart: [{ slug: "test", variantId: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa", text: "", quantity: 1 }], delivery: { recipient_name: "Synthetic test", phone: "9000000000", address_line_1: "Test street", city: "Test", region: "Test", postal_code: "560001" } };
beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.unstubAllEnvs();
  fake.environment = { application: "local", mode: "connected", payment: "test", purchasesEnabled: true };
  fake.order = { id: "local-order", payment_mode: "test", reference: "F2-TEST", user_id: "customer", receipt: "f2_test", total_paise: 10000, currency: "INR", payment_state: "pending", provider_state: "new", provider_order_id: null };
  fake.rpc.mockImplementation(async (name: string) => {
    if (name === "checkout_reserve") return { data: "local-order", error: null };
    if (name === "claim_checkout_provider_order") { const claim = fake.order.provider_state === "new"; if (claim) fake.order.provider_state = "creating"; return { data: claim, error: null }; }
    if (name === "mark_checkout_provider_uncertain") fake.order.provider_state = "uncertain";
    if (name.startsWith("claim_checkout_") && name.endsWith("_for_mode")) return { data: [], error: null };
    return { data: null, error: null };
  });
});
afterEach(() => vi.restoreAllMocks());
describe("provider request uncertainty", () => {
  it("creates once across a timeout and retry, preserving the pending checkout", async () => {
    fake.createOrder.mockRejectedValue(new Error("timeout after provider might have accepted"));
    const first = await startCheckout("customer", "request", "quote", body);
    const retry = await startCheckout("customer", "request", "quote", body);
    expect(first.providerState).toBe("uncertain");
    expect(retry.id).toBe(first.id);
    expect(retry.paymentState).toBe("pending");
    expect(fake.createOrder).toHaveBeenCalledTimes(1);
    expect(fake.rpc).not.toHaveBeenCalledWith("record_verified_checkout_payment", expect.anything());
  });
  it("never starts payment again for an already paid attempt", async () => {
    fake.order.payment_state = "paid";
    fake.order.provider_order_id = "order_Test";
    expect((await startCheckout("customer", "request", "quote", body)).paymentState).toBe("paid");
    expect(fake.createOrder).not.toHaveBeenCalled();
  });
  it("rejects a forged callback before provider lookups or stock mutation", async () => {
    fake.order.provider_order_id = "order_Test";
    await expect(verifyCheckout("customer", "local-order", { razorpay_order_id: "order_Other", razorpay_payment_id: "pay_Test", razorpay_signature: "0".repeat(64) })).rejects.toMatchObject({ status: 400 });
    expect(fake.remoteOrder).not.toHaveBeenCalled();
    expect(fake.remotePayment).not.toHaveBeenCalled();
    expect(fake.rpc).not.toHaveBeenCalled();
  });
  it("uses approved live rules and never recreates an ambiguous live order", async () => {
    fake.environment.application = "production"; fake.environment.payment = "live";
    fake.order.payment_mode = "live";
    vi.stubEnv("CHECKOUT_CONFIG_JSON", JSON.stringify({ revision: "synthetic-live", kind: "approved", shippingPaise: 0, taxMode: "none", taxBasisPoints: 0, pinPrefixes: ["560"] }));
    fake.createOrder.mockRejectedValue(new Error("ambiguous provider timeout"));
    await startCheckout("customer", "request", "quote", body);
    await startCheckout("customer", "request", "quote", body);
    expect(fake.createOrder).toHaveBeenCalledTimes(1);
    expect(fake.rpc).toHaveBeenCalledWith("checkout_reserve", expect.objectContaining({ settings: expect.objectContaining({ paymentMode: "live", kind: "approved" }) }));
  });
  it("does not verify or reconcile a historical Test Mode order with live credentials", async () => {
    fake.environment.payment = "live";
    fake.order.provider_order_id = "order_Test";
    await expect(verifyCheckout("customer", "local-order", {})).rejects.toMatchObject({ status: 409 });
    const status = await refreshOrder("customer", "local-order");
    expect(status.keyId).toBe("");
    expect(fake.rpc).not.toHaveBeenCalled();
    expect(fake.remoteOrder).not.toHaveBeenCalled();
    expect(fake.remotePayment).not.toHaveBeenCalled();
  });
  it("continues live recovery when new purchases are paused and scopes every claim", async () => {
    fake.environment.payment = "live"; fake.environment.purchasesEnabled = false;
    await processPaymentJobs(3);
    expect(fake.rpc).toHaveBeenCalledWith("claim_checkout_webhooks_for_mode", { batch_size: 3, active_payment_mode: "live" });
    expect(fake.rpc).toHaveBeenCalledWith("claim_checkout_reconciliation_for_mode", { batch_size: 3, active_payment_mode: "live" });
  });
  it("withholds the checkout key after payment processing is disabled", () => {
    fake.environment.payment = "disabled";
    vi.stubEnv("NEXT_PUBLIC_RAZORPAY_KEY_ID", "rzp_live_synthetic");
    expect(orderStatus(fake.order as Parameters<typeof orderStatus>[0]).keyId).toBe("");
  });
  it("confirms a live capture from matching fetched evidence while new purchases are paused", async () => {
    fake.environment.payment = "live"; fake.environment.purchasesEnabled = false;
    fake.order.payment_mode = "live"; fake.order.provider_order_id = "order_Live";
    vi.stubEnv("RAZORPAY_KEY_SECRET", "synthetic-callback-secret");
    fake.remoteOrder.mockResolvedValue({ id: "order_Live", amount: 10000, amount_paid: 10000, amount_due: 0, currency: "INR", receipt: "f2_test", status: "paid" });
    fake.remotePayment.mockResolvedValue({ id: "pay_Live", order_id: "order_Live", amount: 10000, currency: "INR", status: "captured", captured: true });
    fake.rpc.mockImplementation(async (name: string, args: Record<string, unknown>) => {
      if (name === "record_verified_checkout_payment" && args.is_captured && args.order_is_paid) fake.order.payment_state = "paid";
      return { data: "paid", error: null };
    });
    const result = await verifyCheckout("customer", "local-order", { razorpay_order_id: "order_Live", razorpay_payment_id: "pay_Live", razorpay_signature: createHmac("sha256", "synthetic-callback-secret").update("order_Live|pay_Live").digest("hex") });
    expect(result.paymentState).toBe("paid");
    expect(fake.rpc).toHaveBeenCalledWith("record_verified_checkout_payment", expect.objectContaining({ amount_paise: 10000, is_captured: true, order_is_paid: true }));
    expect(fake.createOrder).not.toHaveBeenCalled();
  });
  it("rejects a signed callback if the fetched live payment amount does not match", async () => {
    fake.environment.payment = "live"; fake.order.payment_mode = "live"; fake.order.provider_order_id = "order_Live";
    vi.stubEnv("RAZORPAY_KEY_SECRET", "synthetic-callback-secret");
    fake.remoteOrder.mockResolvedValue({ id: "order_Live", amount: 10000, currency: "INR", receipt: "f2_test" });
    fake.remotePayment.mockResolvedValue({ id: "pay_Live", order_id: "order_Live", amount: 1, currency: "INR", status: "captured", captured: true });
    await expect(verifyCheckout("customer", "local-order", { razorpay_order_id: "order_Live", razorpay_payment_id: "pay_Live", razorpay_signature: createHmac("sha256", "synthetic-callback-secret").update("order_Live|pay_Live").digest("hex") })).rejects.toMatchObject({ status: 409 });
    expect(fake.rpc).not.toHaveBeenCalled();
  });
});
