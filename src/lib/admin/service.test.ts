import { describe, expect, it } from "vitest";
import { createAdminFixtures } from "./fixtures";
import { AdminService, calculateMetrics, kolkataPeriod, MemoryAdminRepository, paginate } from "./service";
import { can, type Role } from "./types";

function setup() {
  const repository = new MemoryAdminRepository(createAdminFixtures());
  return { repository, service: new AdminService(repository, () => "2026-12-10T10:00:00.000Z") };
}
describe("admin domain permissions", () => {
  it.each(["owner", "manager", "support"] as Role[])("filters the %s overview on the server", role => {
    const { service } = setup();
    const data = service.overview(role, "2026-12-01", "2026-12-10");
    expect(data.metrics !== null).toBe(can(role, "finance"));
    expect(data.lowStock !== null).toBe(can(role, "inventory"));
  });
  it("denies direct support reads and writes rather than relying on navigation", () => {
    const { service, repository } = setup();
    for (const resource of ["products", "inventory", "audit"]) expect(() => service.list("support", resource, {})).toThrow("permission");
    expect(() => service.detail("support", "products", "arc")).toThrow("permission");
    expect(() => service.execute("support", { action: "inventory.adjust", id: "arc-orange", version: 1, delta: 1, reason: "Sample count" })).toThrow("permission");
    expect(() => service.execute("support", { action: "order.transition", id: "F2-S1042", version: 1, state: "processing" })).toThrow("permission");
    expect(repository.read().audit).toHaveLength(0);
    const list = service.list("support", "orders", {}) as { items: object[] };
    expect(list.items[0]).not.toHaveProperty("capturedPaise");
  });
});
describe("dashboard event periods", () => {
  it("uses half-open Kolkata dates including the end calendar day", () => {
    const { start, end } = kolkataPeriod("2026-12-10", "2026-12-10");
    expect(new Date(start).toISOString()).toBe("2026-12-09T18:30:00.000Z");
    expect(new Date(end).toISOString()).toBe("2026-12-10T18:30:00.000Z");
  });
  it("includes refunds on old captures and permits negative net collections", () => {
    const state = createAdminFixtures();
    state.orders = state.orders.slice(0, 3);
    state.orders[0].capturedAt = "2026-12-09T18:29:59.999Z";
    state.orders[0].refunds = [{ id: "r1", amountPaise: 200_000, processedAt: "2026-12-09T18:30:00.000Z" }];
    state.orders[1].capturedAt = "2026-12-09T18:30:00.000Z";
    state.orders[1].capturedPaise = 100_000;
    state.orders[2].capturedAt = "2026-12-10T18:30:00.000Z";
    state.orders[2].refunds = [{ id: "r2", amountPaise: 50_000, processedAt: "2026-12-10T18:30:00.000Z" }];
    expect(calculateMetrics(state, "2026-12-10", "2026-12-10")).toEqual({ paidOrders: 1, capturedPaise: 100_000, refundedPaise: 200_000, netPaise: -100_000 });
  });
  it("keeps operational queue and financial drill-down filters consistent", () => {
    const { service } = setup();
    const overview = service.overview("owner", "2026-12-10", "2026-12-10");
    const queue = service.list("owner", "orders", { status: "needs_fulfillment" }) as { total: number };
    expect(queue.total).toBe(overview.unfulfilled);
    const captures = service.list("owner", "orders", { from: "2026-12-10", to: "2026-12-10", event: "captures" }) as { total: number };
    const refunds = service.list("owner", "orders", { from: "2026-12-10", to: "2026-12-10", event: "refunds" }) as { total: number };
    expect(captures.total).toBe(overview.metrics!.paidOrders);
    expect(refunds.total).toBe(1);
  });
  it.each([["2026-02-30", "2026-03-01"], ["2026-12-10", "2026-12-01"], ["2025-01-01", "2026-12-01"]])("rejects invalid ranges %s / %s", (from, to) => expect(() => kolkataPeriod(from, to)).toThrow());
});
describe("versioned sample operations", () => {
  it("commits one stock delta, preserving reservations and recording audit and ledger", () => {
    const { service, repository } = setup();
    service.execute("manager", { action: "inventory.adjust", id: "arc-orange", version: 1, delta: -3, reason: "Sample count correction" });
    const state = repository.read();
    expect(state.inventory.find(s => s.id === "arc-orange")).toMatchObject({ onHand: 9, reserved: 2, version: 2 });
    expect(state.ledger[0]).toMatchObject({ delta: -3, balance: 9, actor: "manager" });
    expect(state.audit[0]).toMatchObject({ action: "inventory.adjust", target: "arc-orange" });
    expect(() => service.execute("manager", { action: "inventory.adjust", id: "arc-orange", version: 1, delta: -3, reason: "Duplicate stale count" })).toThrow("changed");
    expect(() => service.execute("manager", { action: "inventory.adjust", id: "arc-orange", version: 2, delta: -8, reason: "Would consume reserved stock" })).toThrow("reserved");
    expect(repository.read().audit).toHaveLength(1);
    expect(repository.read().ledger).toHaveLength(1);
  });
  it("rejects invalid stock deltas without partial writes", () => {
    const { service, repository } = setup();
    for (const delta of [0, 1.5, NaN, 10001]) expect(() => service.execute("owner", { action: "inventory.adjust", id: "arc-orange", version: 1, delta, reason: "Sample reason" })).toThrow();
    expect(repository.read().audit).toHaveLength(0);
  });
  it("blocks unpaid, held and cancelled fulfillment and skips", () => {
    const { service, repository } = setup();
    expect(() => service.execute("owner", { action: "order.transition", id: "F2-S1042", version: 1, state: "shipped", carrier: "Sample", tracking: "https://example.com/track" })).toThrow("transition");
    expect(() => service.execute("manager", { action: "order.transition", id: "F2-S1039", version: 1, state: "processing" })).toThrow("captured");
    repository.transaction(state => { state.orders[0].cancelled = true; });
    expect(() => service.execute("owner", { action: "order.transition", id: "F2-S1042", version: 1, state: "processing" })).toThrow("uncancelled");
    expect(repository.read().audit).toHaveLength(0);
  });
  it("requires safe tracking and rejects a repeated stale shipment", () => {
    const { service, repository } = setup();
    const id = "F2-S1035"; // A captured, packed sample order.
    for (const tracking of ["javascript:alert(1)", "http://example.com/track", "https://user:password@example.com/track"]) expect(() => service.execute("manager", { action: "order.transition", id, version: 1, state: "shipped", carrier: "Sample", tracking })).toThrow("HTTPS");
    service.execute("manager", { action: "order.transition", id, version: 1, state: "shipped", carrier: "Sample courier", tracking: "https://example.com/track" });
    expect(() => service.execute("manager", { action: "order.transition", id, version: 1, state: "shipped", carrier: "Sample courier", tracking: "https://example.com/track" })).toThrow("changed");
    expect(repository.read().orders.find(o => o.id === id)?.timeline.filter(e => e.label.includes("shipped"))).toHaveLength(1);
  });
  it("keeps purchase snapshots unchanged when sample catalog changes", () => {
    const { service, repository } = setup();
    const before = repository.read().orders[0].items;
    service.execute("manager", { action: "product.save", id: "arc", version: 1, name: "Revised sample stand", summary: "A revised sample summary for review.", pricePaise: 125000 });
    expect(repository.read().products[0]).toMatchObject({ status: "draft", version: 2, pricePaise: 125000 });
    expect(repository.read().orders[0].items).toEqual(before);
    expect(() => service.execute("manager", { action: "product.save", id: "arc", version: 1, name: "Stale product", summary: "This should never overwrite the newer draft.", pricePaise: 10000 })).toThrow("changed");
  });
  it("permits support notes and inquiry follow-up without creating orders", () => {
    const { service, repository } = setup();
    service.execute("support", { action: "order.note", id: "F2-S1042", version: 1, note: "Sample customer follow-up." });
    service.execute("support", { action: "inquiry.update", id: "INQ-S209", version: 1, status: "in_progress", assignee: "support", note: "Sample review requested." });
    const state = repository.read();
    expect(state.orders).toHaveLength(14);
    expect(state.inquiries[0]).toMatchObject({ status: "in_progress", assignee: "support", version: 2 });
    expect(state.orders[0].notes[0].text).toBe("Sample customer follow-up.");
    expect(JSON.stringify(state.audit)).not.toContain("Sample customer follow-up.");
  });
  it("validates unknown and malformed mutations", () => {
    const { service } = setup();
    expect(() => service.execute("owner", null as never)).toThrow("Unknown");
    expect(() => service.execute("owner", { action: "audit.delete" } as never)).toThrow("Unknown");
  });
});
describe("pagination", () => {
  it("clamps pages and distinguishes an empty result", () => {
    expect(paginate(Array.from({ length: 11 }, (_, i) => i), "2")).toEqual({ items: [5, 6, 7, 8, 9], page: 2, pages: 3, total: 11 });
    expect(paginate([], "99")).toEqual({ items: [], page: 1, pages: 1, total: 0 });
    expect(paginate([1], "nonsense").page).toBe(1);
  });
});
