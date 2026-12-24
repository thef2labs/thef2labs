import { randomUUID } from "node:crypto";
import { can, type AdminCommand, type AdminQuery, type AdminState, type Fulfillment, type Metrics, type Overview, type PageResult, type Permission, type Role } from "./types";

export class AdminError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}
export function requirePermission(role: Role, permission: Permission) {
  if (!can(role, permission)) throw new AdminError("This preview role does not have permission for that operation.", 403);
}
function text(value: unknown, label: string, min: number, max: number): string {
  if (typeof value !== "string" || value.trim().length < min || value.trim().length > max) throw new AdminError(`${label} must contain ${min}–${max} characters.`);
  return value.trim();
}
function dateValue(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new AdminError("Choose a valid date range.");
  const date = new Date(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(date.valueOf()) || date.toISOString().slice(0, 10) !== value) throw new AdminError("Choose a valid date range.");
  return date.valueOf();
}
export function kolkataPeriod(from: string, to: string) {
  const start = dateValue(from) - 330 * 60_000;
  const end = dateValue(to) + 24 * 60 * 60_000 - 330 * 60_000;
  if (end <= start || end - start > 367 * 24 * 60 * 60_000) throw new AdminError("Choose an ordered date range of at most one year.");
  return { start, end };
}
export function calculateMetrics(state: AdminState, from: string, to: string): Metrics {
  const { start, end } = kolkataPeriod(from, to);
  const within = (at: string) => { const ms = Date.parse(at); return ms >= start && ms < end; };
  const captured = state.orders.filter(o => o.capturedAt && within(o.capturedAt));
  const capturedPaise = captured.reduce((sum, o) => sum + o.capturedPaise, 0);
  const refundedPaise = state.orders.flatMap(o => o.refunds).filter(r => within(r.processedAt)).reduce((sum, r) => sum + r.amountPaise, 0);
  return { paidOrders: captured.length, capturedPaise, refundedPaise, netPaise: capturedPaise - refundedPaise };
}
export function paginate<T>(items: T[], requested = "1"): PageResult<T> {
  const pageSize = 5;
  const pages = Math.max(1, Math.ceil(items.length / pageSize));
  const parsed = /^\d{1,6}$/.test(requested) ? Number(requested) : 1;
  const page = Math.max(1, Math.min(pages, parsed));
  return { items: items.slice((page - 1) * pageSize, page * pageSize), page, pages, total: items.length };
}
function safeTracking(value: unknown) {
  const input = text(value, "Tracking URL", 10, 400);
  let url: URL;
  try { url = new URL(input); } catch { throw new AdminError("Use an HTTPS courier tracking URL."); }
  if (url.protocol !== "https:" || url.username || url.password || url.hostname === "localhost" || /^127\.|^0\.|^\[/.test(url.hostname)) throw new AdminError("Use an HTTPS courier tracking URL without credentials.");
  return url.href;
}
export interface AdminRepository {
  read(): AdminState;
  transaction<T>(work: (draft: AdminState) => T): T;
}
// Fixture-only adapter: synchronous transactions are atomic in this process.
// Connected persistence must implement a real database transaction and row locks.
export class MemoryAdminRepository implements AdminRepository {
  constructor(private state: AdminState) {}
  read() { return structuredClone(this.state); }
  transaction<T>(work: (draft: AdminState) => T) {
    const draft = structuredClone(this.state);
    const result = work(draft);
    this.state = draft;
    return result;
  }
}
export class AdminService {
  constructor(private repository: AdminRepository, private now = () => new Date().toISOString()) {}
  overview(role: Role, from: string, to: string): Overview {
    requirePermission(role, "operations");
    kolkataPeriod(from, to);
    const state = this.repository.read();
    return {
      from, to, refreshedAt: this.now(), metrics: can(role, "finance") ? calculateMetrics(state, from, to) : null,
      unfulfilled: state.orders.filter(o => o.payment === "captured" && !o.cancelled && !["shipped", "delivered"].includes(o.fulfillment)).length,
      lowStock: can(role, "inventory") ? state.inventory.filter(s => s.onHand - s.reserved <= 5).length : null,
      newInquiries: state.inquiries.filter(i => i.status === "new").length,
      exceptions: state.orders.filter(o => o.payment === "review").length,
      recentOrders: state.orders.slice(0, 5).map(({ id, customer, payment, fulfillment }) => ({ id, customer, payment, fulfillment })),
    };
  }
  list(role: Role, resource: string, query: AdminQuery) {
    const permission: Record<string, Permission> = { products: "catalog", inventory: "inventory", orders: "operations", inquiries: "inquiries", audit: "audit" };
    if (!permission[resource]) throw new AdminError("Workspace not found.", 404);
    requirePermission(role, permission[resource]);
    const state = this.repository.read();
    const q = (query.q ?? "").trim().slice(0, 80).toLowerCase();
    const status = query.status ?? "all";
    if (["orders", "inquiries"].includes(resource) && !/^[a-z0-9-]*$/.test(q)) throw new AdminError("Search using a reference with letters, numbers and hyphens only.");
    if (resource === "products") return paginate(state.products.filter(p => (!q || `${p.name} ${p.slug}`.toLowerCase().includes(q)) && (status === "all" || p.status === status)).sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id)), query.page);
    if (resource === "inventory") return { ...paginate(state.inventory.filter(s => (!q || `${s.sku} ${s.product}`.toLowerCase().includes(q)) && (status !== "low" || s.onHand - s.reserved <= 5)).sort((a, b) => (a.onHand - a.reserved) - (b.onHand - b.reserved) || a.sku.localeCompare(b.sku)), query.page), ledger: state.ledger.slice(0, 10) };
    if (resource === "inquiries") return paginate(state.inquiries.filter(i => (!q || i.id.toLowerCase().includes(q)) && (status === "all" || i.status === status)).sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id)), query.page);
    if (resource === "audit") return paginate([...state.audit].reverse(), query.page);
    let orders = state.orders.filter(o => (!q || o.id.toLowerCase().includes(q)) && (status === "needs_fulfillment" ? o.payment === "captured" && !o.cancelled && !["shipped", "delivered"].includes(o.fulfillment) : status === "all" || o.fulfillment === status || o.payment === status));
    if (query.from && query.to) {
      const { start, end } = kolkataPeriod(query.from, query.to);
      // Financial drill-downs include captures and processed refunds in the same event period.
      orders = orders.filter(o => (query.event === "captures" ? [o.capturedAt] : query.event === "refunds" ? o.refunds.map(r => r.processedAt) : [o.capturedAt, ...o.refunds.map(r => r.processedAt)]).some(at => at && Date.parse(at) >= start && Date.parse(at) < end));
    }
    return paginate(orders.sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id)).map(({ id, customer, payment, fulfillment, createdAt, capturedPaise }) => ({ id, customer, payment, fulfillment, createdAt, ...(can(role, "finance") ? { capturedPaise } : {}) })), query.page);
  }
  detail(role: Role, resource: string, id: string) {
    requirePermission(role, resource === "products" ? "catalog" : "operations");
    const state = this.repository.read();
    if (resource === "products") {
      const product = state.products.find(p => p.id === id);
      if (!product) throw new AdminError("Product not found.", 404);
      return { product, variants: state.inventory.filter(v => v.productId === id) };
    }
    if (resource !== "orders") throw new AdminError("Workspace not found.", 404);
    const order = state.orders.find(o => o.id === id);
    if (!order) throw new AdminError("Order not found.", 404);
    return { order };
  }
  execute(role: Role, command: AdminCommand) {
    const permissions: Record<AdminCommand["action"], Permission> = { "inventory.adjust": "inventory", "order.transition": "fulfillment", "order.note": "operations", "inquiry.update": "inquiries", "product.save": "catalog" };
    if (!command || !Object.hasOwn(permissions, command.action)) throw new AdminError("Unknown operation.");
    requirePermission(role, permissions[command.action]);
    const at = this.now();
    const correlation = randomUUID();
    return this.repository.transaction(state => {
      const records = command.action === "inventory.adjust" ? state.inventory : command.action.startsWith("order.") ? state.orders : command.action === "inquiry.update" ? state.inquiries : state.products;
      const record = records.find(r => r.id === command.id);
      if (!record) throw new AdminError("Record not found.", 404);
      if (!Number.isInteger(command.version) || record.version !== command.version) throw new AdminError("This record changed. Reload it and review the newer version before saving.", 409);
      if (command.action === "inventory.adjust") {
        const stock = state.inventory.find(s => s.id === command.id)!;
        if (!Number.isInteger(command.delta) || command.delta === 0 || Math.abs(command.delta) > 10_000) throw new AdminError("Adjustment must be a nonzero whole quantity up to 10,000.");
        const reason = text(command.reason, "Adjustment reason", 5, 240);
        const balance = stock.onHand + command.delta;
        if (balance < stock.reserved || balance > 1_000_000) throw new AdminError("Adjustment would consume reserved stock or exceed the stock limit.");
        stock.onHand = balance;
        state.ledger.unshift({ id: randomUUID(), sku: stock.sku, delta: command.delta, balance, reason, actor: role, at });
      } else if (command.action === "order.note") {
        state.orders.find(o => o.id === command.id)!.notes.push({ text: text(command.note, "Internal note", 3, 1000), actor: role, at });
      } else if (command.action === "order.transition") {
        const order = state.orders.find(o => o.id === command.id)!;
        const next: Record<Fulfillment, Fulfillment | null> = { unfulfilled: "processing", processing: "packed", packed: "shipped", shipped: "delivered", delivered: null };
        if (order.payment !== "captured" || order.held || order.cancelled) throw new AdminError("Only captured, unheld and uncancelled orders can proceed to fulfillment.");
        if (next[order.fulfillment] !== command.state) throw new AdminError("This fulfillment transition is not allowed.");
        if (command.state === "shipped") order.shipment = { carrier: text(command.carrier, "Courier name", 2, 80), tracking: safeTracking(command.tracking) };
        order.fulfillment = command.state;
        order.timeline.push({ label: `Sample fulfillment: ${command.state}`, at });
      } else if (command.action === "inquiry.update") {
        const inquiry = state.inquiries.find(i => i.id === command.id)!;
        if (!["new", "in_progress", "responded", "closed"].includes(command.status) || !["unassigned", "owner", "manager", "support"].includes(command.assignee)) throw new AdminError("Choose a valid inquiry status and assignee.");
        const note = text(command.note, "Follow-up note", 3, 1000);
        inquiry.status = command.status; inquiry.assignee = command.assignee;
        inquiry.notes.push({ text: note, actor: role, at });
      } else {
        const product = state.products.find(p => p.id === command.id)!;
        product.name = text(command.name, "Product name", 3, 100);
        product.summary = text(command.summary, "Summary", 10, 300);
        if (!Number.isSafeInteger(command.pricePaise) || command.pricePaise < 100 || command.pricePaise > 100_000_000) throw new AdminError("Use a valid price between ₹1 and ₹10,00,000.");
        product.pricePaise = command.pricePaise; product.status = "draft";
      }
      record.version += 1;
      state.audit.push({ id: randomUUID(), actor: role, action: command.action, target: command.id, at, result: "accepted", correlation });
      return { message: "Sample change saved. No live service was contacted.", correlation };
    });
  }
}
