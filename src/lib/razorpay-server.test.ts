import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const state = vi.hoisted(() => ({ payment: "live", mode: "connected" }));
vi.mock("server-only", () => ({}));
vi.mock("./environment", () => ({ readEnvironment: () => ({ ...state, purchasesEnabled: false }) }));
import { razorpay } from "./razorpay-server";
import { paymentFailure } from "./payment-diagnostics";

beforeEach(() => {
  state.payment = "live"; state.mode = "connected";
  vi.stubEnv("NEXT_PUBLIC_RAZORPAY_KEY_ID", "rzp_live_synthetic");
  vi.stubEnv("RAZORPAY_KEY_SECRET", "synthetic-secret");
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ id: "order_Synthetic" })));
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
describe("Razorpay mode boundary", () => {
  it.each(["test", "live"])("creates %s orders with the matching credential and server amount", async mode => {
    state.payment = mode; vi.stubEnv("NEXT_PUBLIC_RAZORPAY_KEY_ID", `rzp_${mode}_synthetic`);
    await razorpay.createOrder(12345, "receipt-synthetic", "local-synthetic");
    expect(fetch).toHaveBeenCalledWith("https://api.razorpay.com/v1/orders", expect.objectContaining({
      method: "POST", cache: "no-store", redirect: "error",
      body: JSON.stringify({ amount: 12345, currency: "INR", receipt: "receipt-synthetic", partial_payment: false, notes: { f2_order_id: "local-synthetic", integration: "f2-checkout", payment_mode: mode } }),
    }));
  });
  it.each([["live", "rzp_test_synthetic"], ["test", "rzp_live_synthetic"], ["disabled", "rzp_live_synthetic"]])("rejects %s processing with %s before any provider request", async (mode, key) => {
    state.payment = mode; vi.stubEnv("NEXT_PUBLIC_RAZORPAY_KEY_ID", key);
    await expect(razorpay.createOrder(100, "receipt", "local")).rejects.toThrow("unavailable");
    expect(fetch).not.toHaveBeenCalled();
  });
  it("never automatically retries an ambiguous order or refund creation", async () => {
    vi.mocked(fetch).mockRejectedValue(new Error("synthetic timeout"));
    await expect(razorpay.createOrder(100, "receipt", "local")).rejects.toThrow();
    expect(fetch).toHaveBeenCalledTimes(1);
    await expect(razorpay.createRefund("pay_Synthetic", 100, "receipt", "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa")).rejects.toThrow();
    expect(fetch).toHaveBeenCalledTimes(2);
  });
  it("checks credentials with GET only and discards provider records", async () => {
    expect(await razorpay.checkConnection()).toBeUndefined();
    expect(fetch).toHaveBeenCalledExactlyOnceWith("https://api.razorpay.com/v1/orders?count=1", expect.objectContaining({ method: "GET" }));
  });
  it("retains an authentication status without leaking the provider response body", async () => {
    vi.mocked(fetch).mockResolvedValue(new Response("sensitive-provider-response", { status: 401 }));
    let failure: unknown;
    try { await razorpay.checkConnection(); } catch (error) { failure = error; }
    expect(paymentFailure(failure)).toEqual({ category: "authentication", providerStatus: 401 });
    expect(String(failure)).not.toContain("sensitive-provider-response");
  });
});
