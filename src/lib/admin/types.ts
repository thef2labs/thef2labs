export type Role = "owner" | "manager" | "support";
export type Permission = "operations" | "finance" | "catalog" | "inventory" | "fulfillment" | "inquiries" | "settings" | "staff" | "audit";
export const rolePermissions: Record<Role, readonly Permission[]> = {
  owner: ["operations", "finance", "catalog", "inventory", "fulfillment", "inquiries", "settings", "staff", "audit"],
  manager: ["operations", "finance", "catalog", "inventory", "fulfillment", "inquiries", "audit"],
  support: ["operations", "inquiries"],
};
export const can = (role: Role, permission: Permission) => rolePermissions[role].includes(permission);
export type Fulfillment = "unfulfilled" | "processing" | "packed" | "shipped" | "delivered";
export type Payment = "captured" | "pending" | "review" | "failed";
export type Order = {
  id: string; customer: string; contact: string; createdAt: string; capturedAt: string | null;
  payment: Payment; fulfillment: Fulfillment; held: boolean; cancelled: boolean;
  items: { name: string; sku: string; quantity: number; unitPaise: number; personalization: string }[];
  deliveryPaise: number; taxPaise: number; capturedPaise: number;
  refunds: { id: string; processedAt: string; amountPaise: number }[];
  notes: { text: string; actor: Role; at: string }[];
  timeline: { label: string; at: string }[];
  shipment: { carrier: string; tracking: string } | null; version: number;
};
export type AdminProduct = {
  id: string; name: string; slug: string; summary: string; category: string;
  pricePaise: number; image: string; status: "draft" | "concept";
  version: number; variantIds: string[];
};
export type Stock = { id: string; productId: string; product: string; sku: string; finish: string; onHand: number; reserved: number; version: number };
export type InquiryStatus = "new" | "in_progress" | "responded" | "closed";
export type Inquiry = {
  id: string; type: "contact" | "bulk" | "custom"; subject: string; customer: string;
  status: InquiryStatus; assignee: "unassigned" | "owner" | "manager" | "support";
  createdAt: string; version: number; notes: { text: string; actor: Role; at: string }[];
};
export type AuditEvent = { id: string; actor: Role; action: string; target: string; at: string; result: "accepted"; correlation: string };
export type LedgerEntry = { id: string; sku: string; delta: number; balance: number; reason: string; actor: Role; at: string };
export type AdminState = { products: AdminProduct[]; inventory: Stock[]; orders: Order[]; inquiries: Inquiry[]; audit: AuditEvent[]; ledger: LedgerEntry[] };
export type PageResult<T> = { items: T[]; page: number; pages: number; total: number };
export type Metrics = { paidOrders: number; capturedPaise: number; refundedPaise: number; netPaise: number };
export type Overview = {
  from: string; to: string; refreshedAt: string; metrics: Metrics | null;
  unfulfilled: number; lowStock: number | null; newInquiries: number; exceptions: number;
  recentOrders: Pick<Order, "id" | "customer" | "payment" | "fulfillment">[];
};
export type AdminQuery = { page?: string; status?: string; q?: string; from?: string; to?: string; event?: string };
export type AdminCommand =
  | { action: "inventory.adjust"; id: string; version: number; delta: number; reason: string }
  | { action: "order.transition"; id: string; version: number; state: Fulfillment; carrier?: string; tracking?: string }
  | { action: "order.note"; id: string; version: number; note: string }
  | { action: "inquiry.update"; id: string; version: number; status: InquiryStatus; assignee: Inquiry["assignee"]; note: string }
  | { action: "product.save"; id: string; version: number; name: string; summary: string; pricePaise: number };
