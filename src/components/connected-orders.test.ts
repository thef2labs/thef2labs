import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, it, vi } from "vitest";
import { ConnectedOrders } from "./connected-orders";
import { requireAccount } from "@/lib/supabase/session";

vi.mock("@/lib/supabase/session", () => ({ requireAccount: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }), notFound: () => { throw new Error("not-found"); }, redirect: () => { throw new Error("redirect"); } }));
const id = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const record = { id, reference: "F2-TEST", payment_state: "pending", total_paise: 129900, subtotal_paise: 129900, shipping_paise: 0, tax_paise: 0, tax_mode: "none", delivery_snapshot: { recipient_name: "Test customer", address_line_1: "Saved street", city: "Test", region: "Test", postal_code: "560001" }, created_at: "2026-12-22T00:00:00Z", expires_at: "2026-12-22T00:15:00Z", paid_at: null };
const from = vi.fn();
function session(state: string, visible = true, mode = "test") {
  from.mockImplementation((table: string) => ({ select() { return this; }, eq() { return this; }, maybeSingle: async () => ({ data: table === "orders" && visible ? { ...record, payment_state: state, payment_mode: mode } : null, error: null }), order: async () => ({ data: table === "order_items" ? [{ id: "item", product_name: "Saved purchase name", variant_name: "Orange", personalization: "<script>bad</script>", quantity: 1, unit_paise: 129900, total_paise: 129900, image: "/images/controller.webp" }] : [], error: null }) }));
  vi.mocked(requireAccount).mockResolvedValue({ user: { id: "customer" }, client: { from, rpc: async () => ({ data: [], error: null }) } } as never);
}
beforeEach(() => { vi.clearAllMocks(); });
it.each([
  ["pending", "This is not a paid confirmation", "Continue this checkout"],
  ["authorized", "This is not a paid confirmation", "Continue this checkout"],
  ["expired", "This checkout is unpaid.", "Unpaid checkout expired"],
  ["paid", "Your test payment is verified.", "Payment captured"],
  ["payment_received_review", "Payment received. A review is needed.", "Please do not pay again"],
])("renders %s with the correct payment meaning", async (state, message, action) => {
  session(state);
  const html = renderToStaticMarkup(await ConnectedOrders({ id }));
  expect(html).toContain(message);
  expect(html).toContain(action);
  expect(html).toContain("Saved purchase name");
  expect(html).toContain("&lt;script&gt;");
  expect(html).not.toContain("<script>bad");
  if (["paid", "expired", "payment_received_review"].includes(state)) expect(html).not.toContain("Continue this checkout");
});
it("does not render snapshots when the owner-scoped lookup finds no order", async () => {
  session("paid", false);
  await expect(ConnectedOrders({ id })).rejects.toThrow("not-found");
});
it("renders live paid receipts without claiming that no real money moved", async () => {
  session("paid", true, "live");
  const html = renderToStaticMarkup(await ConnectedOrders({ id }));
  expect(html).toContain("Your payment is verified.");
  expect(html).not.toContain("Test Mode");
  expect(html).not.toContain("No real money");
});
