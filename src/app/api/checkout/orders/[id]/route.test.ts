import { beforeEach, expect, it, vi } from "vitest";
const fake = vi.hoisted(() => ({ user: vi.fn(), owned: vi.fn(), status: vi.fn(), refresh: vi.fn(), cancel: vi.fn(), after: vi.fn() }));
vi.mock("@/lib/checkout-http", () => ({ checkoutUser: fake.user, checkoutReply: (body: object, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } }), checkoutFailure: () => Response.json({ error: "Not found" }, { status: 404 }) }));
vi.mock("@/lib/checkout-service", () => ({ ownedOrder: fake.owned, orderStatus: fake.status, refreshOrder: fake.refresh, cancelCheckout: fake.cancel }));
vi.mock("next/server", () => ({ after: fake.after }));
import { GET } from "./route";
const id = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa", context = { params: Promise.resolve({ id }) };
beforeEach(() => {
  vi.clearAllMocks(); fake.user.mockResolvedValue({ id: "verified-customer" });
  fake.owned.mockResolvedValue({ id, payment_state: "pending" });
  fake.status.mockReturnValue({ id, paymentState: "pending" });
  fake.refresh.mockResolvedValue({ id, paymentState: "paid" });
});
it("responds with owned stored state before scheduling read-only provider recovery", async () => {
  const response = await GET(new Request(`https://store.example/api/checkout/orders/${id}?snapshot=1`), context);
  expect(await response.json()).toEqual({ order: { id, paymentState: "pending" } });
  expect(fake.owned).toHaveBeenCalledWith("verified-customer", id);
  expect(fake.refresh).not.toHaveBeenCalled(); expect(fake.after).toHaveBeenCalledOnce();
  await fake.after.mock.calls[0][0]();
  expect(fake.refresh).toHaveBeenCalledWith("verified-customer", id);
});
it("keeps explicit pre-payment/status verification synchronous", async () => {
  const response = await GET(new Request(`https://store.example/api/checkout/orders/${id}`), context);
  expect(await response.json()).toEqual({ order: { id, paymentState: "paid" } });
  expect(fake.refresh).toHaveBeenCalledWith("verified-customer", id); expect(fake.after).not.toHaveBeenCalled();
});
it("does not recover or expose another customer's order", async () => {
  fake.owned.mockRejectedValue(new Error("not found"));
  expect((await GET(new Request(`https://store.example/api/checkout/orders/${id}?snapshot=1`), context)).status).toBe(404);
  expect(fake.after).not.toHaveBeenCalled(); expect(fake.refresh).not.toHaveBeenCalled();
});
it("does not schedule more provider work for a captured order", async () => {
  fake.owned.mockResolvedValue({ id, payment_state: "paid" }); fake.status.mockReturnValue({ id, paymentState: "paid" });
  expect((await GET(new Request(`https://store.example/api/checkout/orders/${id}?snapshot=1`), context)).status).toBe(200);
  expect(fake.after).not.toHaveBeenCalled();
});
