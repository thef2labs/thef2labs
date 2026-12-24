import Link from "next/link";
import { cookies } from "next/headers";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { adminData } from "@/lib/admin/operations-server";
import type { AdminOrderPage } from "@/lib/admin/operations-types";
import type { Role } from "@/lib/admin/types";
import { kolkataPeriod } from "@/lib/admin/service";
import { formatInr } from "@/lib/money";
import { readEnvironment } from "@/lib/environment";
import { Badge, Empty, Heading, Panel, Pagination, pageLink, when } from "./operations-ui";
import { OrderSearch } from "./order-search";
export async function OperationsOrders({ client, userId, role, filters }: { client: SupabaseClient<Database>; userId: string; role: Role; filters: Record<string, string> }) {
  let query = "";
  try { const stored = JSON.parse(Buffer.from((await cookies()).get("f2_admin_order_search")?.value ?? "", "base64url").toString()); if (stored.userId === userId && typeof stored.query === "string" && stored.query.length <= 160) query = stored.query; } catch { /* Invalid or expired private search starts empty. */ }
  const page = Number(filters.page || 1); const payment = filters.payment ?? "", fulfillment = filters.fulfillment ?? "", event = role === "support" ? "" : filters.event ?? "";
  let period: { start: number; end: number } | null = null;
  if (event) { try { period = kolkataPeriod(filters.from ?? "", filters.to ?? ""); } catch { return <><Heading title="Choose a valid event period."/><Link href="/admin/orders">Reset order filters</Link></>; } }
  const result = await client.rpc("admin_orders_for_mode", { active_payment_mode: readEnvironment().payment === "test" ? "test" : "live", page_no: Number.isSafeInteger(page) && page > 0 && page <= 10000 ? page : 1, query_text: query, payment_filter: payment, fulfillment_filter: fulfillment, event_filter: event, period_start: period ? new Date(period.start).toISOString() : null!, period_end: period ? new Date(period.end).toISOString() : null! });
  const data = adminData<AdminOrderPage>(result);
  const context = Object.fromEntries(Object.entries({ payment, fulfillment, event, from: filters.from, to: filters.to }).filter(([, value]) => !!value)) as Record<string, string>;
  const returnTo = pageLink("/admin/orders", context, data.page);
  return <><Heading title="Orders"/><Panel title="Order workspace"><OrderSearch initial={query} destination={pageLink("/admin/orders", context, 1)}/><form method="get" className="admin-filters"><label>Payment<select name="payment" defaultValue={payment}><option value="">All payments</option>{["pending", "authorized", "paid", "expired", "payment_received_review", "attention"].map(state => <option value={state} key={state}>{state.replaceAll("_", " ")}</option>)}</select></label><label>Fulfillment<select name="fulfillment" defaultValue={fulfillment}><option value="">All fulfillment</option>{["needs_fulfillment", "resolution", ...(role !== "support" ? ["refund_review"] : []), "unfulfilled", "processing", "packed", "shipped", "delivered", "cancelled"].map(state => <option value={state} key={state}>{state.replaceAll("_", " ")}</option>)}</select></label>{event && <><input type="hidden" name="event" value={event}/><input type="hidden" name="from" value={filters.from}/><input type="hidden" name="to" value={filters.to}/><span>{event} · {filters.from} to {filters.to} IST</span></>}<button className="admin-button admin-button-secondary">Apply filters</button><Link href="/admin/orders" className="admin-reset-filter">Reset filters</Link></form>
    {data.items.length ? <div className="admin-table-scroll" role="region" aria-label="Order records" tabIndex={0}><table><thead><tr><th>Order · IST</th><th>Customer</th><th>Payment</th><th>Fulfillment</th><th>Total</th><th/></tr></thead><tbody>{data.items.map(order => <tr key={order.id}><td><Link className="admin-reference" href={`/admin/orders/${order.id}?${new URLSearchParams({ returnTo })}`}>{order.reference}</Link><small>{when(order.createdAt)}</small></td><td>{order.customer}</td><td><Badge value={order.paymentState}/></td><td><Badge value={order.fulfillmentState}/>{order.cancellationState === "requested" && <small>Cancellation requested</small>}</td><td className="admin-numeric">{formatInr(order.totalPaise)}</td><td><Link className="admin-row-link" href={`/admin/orders/${order.id}?${new URLSearchParams({ returnTo })}`}>Open order ↗</Link></td></tr>)}</tbody></table></div> : <Empty title="No matching orders.">Try another filter or clear your private customer search.</Empty>}<Pagination page={data.page} total={data.total} href={p => pageLink("/admin/orders", context, p)}/></Panel></>;
}
