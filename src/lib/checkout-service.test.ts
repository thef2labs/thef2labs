import { beforeEach, describe, expect, it, vi } from "vitest";
const fake = vi.hoisted(() => ({ rpc: vi.fn(), order: {} as Record<string, unknown>, createOrder: vi.fn(), remoteOrder: vi.fn(), remotePayment: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("./environment", () => ({ readEnvironment: () => ({ application: "local", mode: "connected", payment: "test", purchasesEnabled: true }) }));
vi.mock("./supabase/server", () => ({ createSupabaseAdminClient: () => ({ rpc: fake.rpc, from: () => ({ select: () => ({ eq: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { ...fake.order }, error: null }) }) }) }) }) }) }));
vi.mock("./razorpay-server", () => ({ razorpay: { createOrder: fake.createOrder, order: fake.remoteOrder, payment: fake.remotePayment } }));
import { startCheckout, verifyCheckout } from "./checkout-service";

const body = { cart: [{ slug: "test", variantId: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa", text: "", quantity: 1 }], delivery: { recipient_name: "Synthetic test", phone: "9000000000", address_line_1: "Test street", city: "Test", region: "Test", postal_code: "560001" } };
beforeEach(() => {
  vi.clearAllMocks();
  fake.order = { id: "local-order", reference: "F2-TEST", user_id: "customer", receipt: "f2_test", total_paise: 10000, currency: "INR", payment_state: "pending", provider_state: "new", provider_order_id: null };
  fake.rpc.mockImplementation(async (name: string) => {
    if (name === "checkout_reserve") return { data: "local-order", error: null };
    if (name === "claim_checkout_provider_order") { const claim = fake.order.provider_state === "new"; if (claim) fake.order.provider_state = "creating"; return { data: claim, error: null }; }
    if (name === "mark_checkout_provider_uncertain") fake.order.provider_state = "uncertain";
    return { data: null, error: null };
  });
});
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
});
