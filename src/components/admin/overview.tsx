import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import type { Role } from "@/lib/admin/types";
import type { AdminOverview, AdminOrderPage } from "@/lib/admin/operations-types";
import { adminData } from "@/lib/admin/operations-server";
import { kolkataPeriod } from "@/lib/admin/service";
import { formatInr } from "@/lib/money";
import { Badge, Empty, Heading, Panel, when } from "./operations-ui";
import { OrderSearch } from "./order-search";
import { RefreshOverview } from "./refresh-overview";
import { readEnvironment } from "@/lib/environment";

export async function OperationsOverview({ client, role, from, to }: { client: SupabaseClient<Database>; role: Role; from?: string; to?: string }) {
  const paymentMode = readEnvironment().payment === "test" ? "test" : "live";
  const dateFormat = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" });
  const today = dateFormat.format(new Date());
  const first = from ?? today, last = to ?? today;
  let start: number, end: number;
  try { ({ start, end } = kolkataPeriod(first, last)); }
  catch { return <><Heading title="Overview"/><p role="alert">Choose dates in order, covering no more than one year.</p><Link href="/admin" className="admin-button">Reset dates</Link></>; }
  const [overview, recent] = await Promise.all([
    client.rpc("admin_overview_for_mode", { active_payment_mode: paymentMode, period_start: new Date(start).toISOString(), period_end: new Date(end).toISOString() }),
    client.rpc("admin_orders_for_mode", { active_payment_mode: paymentMode, page_no: 1 }),
  ]);
  const data = adminData<AdminOverview>(overview), orders = adminData<AdminOrderPage>(recent);
  const eventHref = (event: string) => `/admin/orders?${new URLSearchParams({ event, from: first, to: last })}`;
  const metrics = data.metrics ? [
    ["Paid orders", String(data.metrics.paidOrders), eventHref("captures")],
    ["Captured payments", formatInr(data.metrics.capturedPaise), eventHref("captures")],
    ["Processed refunds", formatInr(data.metrics.refundedPaise), eventHref("refunds")],
    ["Net captured", formatInr(data.metrics.netPaise), eventHref("net")],
  ] : [];
  const queues: [string, number, string][] = [
    ["Orders to fulfill", data.unfulfilled, "/admin/orders?fulfillment=needs_fulfillment"],
    ["New inquiries", data.newInquiries, "/admin/inquiries?status=new"],
    ...(data.lowStock !== null ? [["Low stock", data.lowStock, "/admin/inventory?low=1"] as [string, number, string]] : []),
    ["Returns & cancellations", data.resolutionRequests, "/admin/orders?fulfillment=resolution"],
    ["Payment review", data.paymentReview, "/admin/orders?payment=attention"],
    ...(data.refundReview !== null ? [["Refund review", data.refundReview, "/admin/orders?fulfillment=refund_review"] as [string, number, string]] : []),
  ];
  const dayStart = kolkataPeriod(today, today).start;
  const shortcuts = [
    ...(role !== "support" ? [["New product", "/admin/products/new"], ["Collections", "/admin/collections"], ["Inventory", "/admin/inventory"]] : []),
    ["All inquiries", "/admin/inquiries"],
  ];

  return <div className="op-overview">
    <Heading title="Overview" action={<><RefreshOverview/>{role !== "support" && <Link href="/admin/products/new" className="admin-button">+ New product</Link>}</>}/>
    <p className="op-overview-updated">Updated {when(data.refreshedAt)} IST</p>
    {metrics.length > 0 && <section className="op-payment-summary" aria-label="Payment summary">
      <div className="op-period-toolbar">
        <nav className="op-period-presets" aria-label="Payment date presets">{[["Today", 1], ["Last 7 days", 7], ["Last 30 days", 30]].map(([name, days]) => {
          const date = dateFormat.format(new Date(dayStart - (Number(days) - 1) * 86400000));
          return <Link key={name} href={`/admin?${new URLSearchParams({ from: date, to: today })}`} aria-current={first === date && last === today ? "date" : undefined}>{name}</Link>;
        })}</nav>
        <form key={`${first}:${last}`} method="get" aria-label="Payment period" className="op-period-form"><label>From<input name="from" type="date" required defaultValue={first}/></label><label>To<input name="to" type="date" required defaultValue={last}/></label><button className="admin-button admin-button-secondary">Apply</button></form>
      </div>
      <div className="admin-metric-grid">{metrics.map(([title, value, path]) => <Link className="admin-metric" key={title} href={path}><div><span>{title}</span><span aria-hidden="true">↗</span></div><strong>{value}</strong></Link>)}</div>
      <details className="op-metric-help"><summary>About these totals</summary><p>{paymentMode === "test" ? "Test" : "Live"} Mode payments. Full IST calendar days. Captured amounts include delivery and tax; net captured subtracts processed refunds. These figures are not profit or settlement balances.</p></details>
    </section>}
    <div className="admin-overview-grid">
      <div>
        <Panel title="Needs attention" className="op-work-queues" action={<span className="admin-subtle">All open work</span>}><div className="admin-queues">{queues.map(([title, count, path]) => <Link key={title} href={path}><div><strong>{title}</strong></div><span>{count}</span><span aria-hidden="true">→</span></Link>)}</div></Panel>
        <Panel title="Recent orders" className="op-recent-panel" action={<Link href="/admin/orders">View all →</Link>}>
          {orders.items.length ? <div className="admin-table-scroll" role="region" aria-label="Recent orders" tabIndex={0}><table><thead><tr><th>Order · IST</th><th>Customer</th><th>Payment</th><th>Fulfillment</th>{role !== "support" && <th>Total</th>}</tr></thead><tbody>{orders.items.slice(0, 5).map(order => <tr key={order.id}><td><Link className="admin-row-link admin-reference" href={`/admin/orders/${order.id}`}>{order.reference}</Link><small>{when(order.createdAt)}</small></td><td>{order.customer}</td><td><Badge value={order.paymentState}/></td><td><Badge value={order.fulfillmentState}/></td>{role !== "support" && <td className="admin-numeric">{formatInr(order.totalPaise)}</td>}</tr>)}</tbody></table></div> : <Empty title="No orders yet.">Orders will appear here after checkout.</Empty>}
        </Panel>
      </div>
      <div>
        <Panel title="Order search" className="op-search-panel"><OrderSearch initial="" destination="/admin/orders?page=1" compact/></Panel>
        <Panel title="Shortcuts" className="op-shortcuts-panel"><div className="op-shortcuts">{shortcuts.map(([title, path]) => <Link key={title} href={path}>{title}<span aria-hidden="true">→</span></Link>)}</div></Panel>
        {data.queuedNotifications !== null && <p className="op-delivery-status"><strong>{data.queuedNotifications}</strong> notifications queued<span>Pending delivery</span></p>}
      </div>
    </div>
  </div>;
}
