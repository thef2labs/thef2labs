export type CatalogDraft = {
  name: string; slug: string; collectionId: string; summary: string; description: string;
  pricePaise: number; compareAtPaise: number | null; personalizationLimit: number | null; surchargePaise: number;
  details: { material: string; dimensions: string; compatibility: string; contents: string; care: string; development_sample?: boolean };
  assetIds: string[]; variants: { id: string; sku: string; name: string; color: string; priceAdjustmentPaise: number; active: boolean; assetIds: string[] }[];
};
export type CatalogRecord = { id: string; version: number; active: boolean; hasDraft: boolean; draft: CatalogDraft };
export type AdminOverview = { metrics: { paidOrders: number; capturedPaise: number; refundedPaise: number; netPaise: number } | null; refreshedAt: string; unfulfilled: number; newInquiries: number; lowStock: number | null; paymentReview: number; refundReview: number | null; resolutionRequests: number; queuedNotifications: number | null };
export type AdminOrderRow = { id: string; reference: string; customer: string; paymentState: string; fulfillmentState: string; cancellationState: string; totalPaise: number; createdAt: string };
export type AdminOrderPage = { page: number; total: number; items: AdminOrderRow[] };
export type AdminOrder = AdminOrderRow & {
  paymentMode: string; providerState: string; subtotalPaise: number; shippingPaise: number; taxPaise: number; taxMode: string;
  paidAt: string | null; expiresAt: string; held: boolean; version: number; email: string; providerPaymentId: string | null;
  delivery: Record<string, string>; shipment: { carrier: string; reference: string; url: string | null; shippedAt: string; deliveredAt: string | null } | null;
  items: { id: string; variantId: string; name: string; variantName: string; sku: string; image: string; personalization: string; quantity: number; unitPaise: number; totalPaise: number }[];
  notes: { id: string; actorId: string; note: string; createdAt: string }[];
  events: { id: string; kind: string; previousState: string | null; state: string; createdAt: string }[];
  refunds: { id: string; amountPaise: number; state: string; reason: string | null; createdAt: string; processedAt: string | null }[];
  requests: { id: string; kind: string; reason: string; state: string; version: number; disposition: string | null; decisionReason: string | null; createdAt: string }[];
};
export type AdminSearch = Record<string, string | string[] | undefined>;
export type AdminActivityPage = { page: number; total: number; archivedCount: number; items: { id: string; action: string; targetId: string; actorUserId: string | null; correlationId: string; createdAt: string; testSample: boolean; context: string }[] };
