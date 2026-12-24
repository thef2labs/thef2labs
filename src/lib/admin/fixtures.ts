import { products } from "../catalog";
import type { AdminState, Order } from "./types";

export const samplePeriod = { from: "2026-12-01", to: "2026-12-10" };
export function createAdminFixtures(): AdminState {
  const orders: Order[] = Array.from({ length: 14 }, (_, i) => {
    const product = products[i % products.length];
    const payment = i === 3 ? "review" : i === 5 ? "pending" : i === 9 ? "failed" : "captured";
    const at = `2026-12-${String(10 - Math.floor(i / 2)).padStart(2, "0")}T${i % 2 ? "04" : "08"}:30:00.000Z`;
    return {
      id: `F2-S${1042 - i}`, customer: ["Asha Sample", "Dev Sample", "Mira Sample", "Ravi Sample"][i % 4],
      contact: "s•••••@example.test", createdAt: at, capturedAt: payment === "captured" ? at : null,
      payment, fulfillment: i < 7 ? "unfulfilled" : i < 11 ? "packed" : "shipped", held: i === 3, cancelled: false,
      items: [{ name: product.name, sku: product.variants[0].id.toUpperCase(), quantity: 1, unitPaise: product.price, personalization: i === 1 ? "SAMPLE" : "" }],
      deliveryPaise: 0, taxPaise: 0, capturedPaise: payment === "captured" ? product.price : 0,
      refunds: i === 13 ? [{ id: "sample-refund-1", processedAt: "2026-12-10T05:00:00.000Z", amountPaise: product.price }] : [],
      notes: [], timeline: [{ label: "Sample order created", at }, { label: `Sample payment: ${payment}`, at }],
      shipment: i >= 11 ? { carrier: "Sample courier", tracking: "https://example.com/tracking/sample" } : null, version: 1,
    };
  });
  return {
    products: products.map(p => ({ id: p.id, name: p.name, slug: p.slug, summary: p.summary, category: p.category, pricePaise: p.price, image: p.images[0], status: "concept", version: 1, variantIds: p.variants.map(v => v.id) })),
    inventory: products.flatMap(p => p.variants.map((v, i) => ({ id: v.id, productId: p.id, product: p.name, sku: v.id.toUpperCase(), finish: v.name, onHand: v.stock, reserved: v.stock && i === 0 ? 2 : 0, version: 1 }))),
    orders,
    inquiries: Array.from({ length: 9 }, (_, i) => ({ id: `INQ-S${209 - i}`, type: i % 3 === 0 ? "bulk" : i % 3 === 1 ? "custom" : "contact", subject: ["Studio desk gifting · 40 pieces", "Custom controller display", "Material and care question"][i % 3], customer: ["Mira Sample", "Ravi Sample", "Dev Sample"][i % 3], status: i < 4 ? "new" : i < 7 ? "in_progress" : "closed", assignee: i < 4 ? "unassigned" : "support", createdAt: `2026-12-${String(10 - i).padStart(2, "0")}T06:00:00.000Z`, version: 1, notes: [] })),
    audit: [], ledger: [],
  };
}
