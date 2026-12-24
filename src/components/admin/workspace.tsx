"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { can, rolePermissions, type AdminCommand, type AdminProduct, type AuditEvent, type Fulfillment, type Inquiry, type LedgerEntry, type Order, type Overview, type PageResult, type Role, type Stock } from "@/lib/admin/types";
import type { LaunchApproval } from "@/lib/launch-inputs";
import { Brand } from "@/components/brand";

type Mutation = (command: AdminCommand) => Promise<boolean>;
type WorkProps = { mutate: Mutation; busy: boolean; role: Role };
type OrderRow = Pick<Order, "id" | "customer" | "payment" | "fulfillment" | "createdAt"> & { capturedPaise?: number };
const money = (paise: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(paise / 100);
const when = (value: string) => new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(value));
const label = (value: string) => value.replaceAll("_", " ");
const navigation = [
  { path: "", title: "Overview", icon: "overview", permission: "operations" },
  { path: "orders", title: "Orders", icon: "orders", permission: "operations" },
  { path: "products", title: "Products", icon: "products", permission: "catalog" },
  { path: "inventory", title: "Inventory", icon: "inventory", permission: "inventory" },
  { path: "inquiries", title: "Inquiries", icon: "inquiries", permission: "inquiries" },
  { path: "audit", title: "Activity log", icon: "audit", permission: "audit" },
  { path: "staff", title: "Staff & access", icon: "staff", permission: "staff" },
  { path: "settings", title: "Launch readiness", icon: "settings", permission: "settings" },
] as const;
function NavIcon({ name }: { name: string }) {
  const paths: Record<string, ReactNode> = {
    overview: <><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></>,
    orders: <><path d="M6 5h12l2 16H4L6 5Z"/><path d="M9 7V5a3 3 0 0 1 6 0v2"/></>,
    products: <><path d="m12 3 9 5v9l-9 5-9-5V8l9-5Z"/><path d="m3 8 9 5 9-5M12 13v9M7 5.8l9 5"/></>,
    inventory: <><path d="M3 4h18v5H3zM5 9v12h14V9M9 13h6"/></>,
    inquiries: <><path d="M3 4h18v13H8l-5 4V4Z"/><path d="M7 9h10M7 13h6"/></>,
    audit: <><path d="M6 3h12v18H6zM9 8h6M9 12h6M9 16h3"/></>,
    staff: <><circle cx="9" cy="8" r="3"/><path d="M3 21v-3a6 6 0 0 1 12 0v3M16 5a3 3 0 0 1 0 6M18 15a6 6 0 0 1 3 6"/></>,
    settings: <><path d="m4 13 5 5L20 6"/><circle cx="12" cy="12" r="10"/></>,
  };
  return <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}
function Badge({ value }: { value: string }) { return <span className={`admin-badge admin-badge-${value}`}>{label(value)}</span>; }
function Empty({ children }: { children: ReactNode }) { return <div className="admin-empty"><span aria-hidden="true">↗</span><h2>Nothing here yet.</h2><p>{children}</p></div>; }
function Panel({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) { return <section className="admin-panel"><div className="admin-panel-heading"><h2>{title}</h2>{action}</div>{children}</section>; }

export function AdminWorkspace({ path, environment }: { path: string[]; environment: string }) {
  const router = useRouter();
  const search = useSearchParams();
  const searchString = search.toString();
  const role: Role = ["owner", "manager", "support"].includes(search.get("role") ?? "") ? search.get("role") as Role : "owner";
  const view = path[0] ?? "overview";
  const title = navigation.find(n => n.path === (path[0] ?? ""))?.title ?? "Overview";
  const permission = navigation.find(n => n.path === (path[0] ?? ""))?.permission ?? "operations";
  const allowed = can(role, permission);
  const [menu, setMenu] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ text: string; error: boolean } | null>(null);
  const params = new URLSearchParams(searchString);
  params.set("role", role); params.set("view", view);
  if (path[1]) params.set("id", path[1]);
  const api = `/api/admin-preview?${params}`;
  const resourceKey = `${api}&refresh=${refresh}`;
  const [result, setResult] = useState<{ key: string; data?: unknown; error?: string }>({ key: "" });
  const loading = allowed && result.key !== resourceKey;
  const data = result.key === resourceKey ? result.data : undefined;
  const error = result.key === resourceKey ? result.error : undefined;
  useEffect(() => {
    if (!allowed) return;
    const controller = new AbortController();
    fetch(api, { signal: controller.signal, cache: "no-store" }).then(async response => {
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "The preview could not be loaded.");
      return body;
    }).then(body => { if (!controller.signal.aborted) setResult({ key: resourceKey, data: body }); })
      .catch((failure: Error) => { if (!controller.signal.aborted) setResult({ key: resourceKey, error: failure.message || "The preview could not be loaded." }); });
    return () => controller.abort();
  }, [api, resourceKey, allowed]);
  function updateSearch(values: Record<string, string>) {
    const next = new URLSearchParams(searchString);
    for (const [key, value] of Object.entries(values)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    router.push(`/admin${path.length ? `/${path.map(encodeURIComponent).join("/")}` : ""}?${next}`);
    setNotice(null);
  }
  const href = (route: string, values: Record<string, string> = {}) => {
    const next = new URLSearchParams({ role, ...values });
    return `/admin${route ? `/${route}` : ""}?${next}`;
  };
  const detailHref = (id: string) => href(`${view}/${encodeURIComponent(id)}`, { returnTo: `/admin/${view}?${searchString}` });
  const returnTo = search.get("returnTo");
  const safeReturn = returnTo && new RegExp(`^/admin/${view}\\?(?!.*[\\r\\n])`).test(returnTo) ? returnTo : href(view);
  async function mutate(command: AdminCommand) {
    setBusy(true); setNotice(null);
    try {
      const response = await fetch(`/api/admin-preview?role=${role}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(command) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error);
      setNotice({ text: body.message, error: false }); setRefresh(n => n + 1);
      return true;
    } catch (failure) { setNotice({ text: failure instanceof Error ? failure.message : "The change could not be saved. Try again.", error: true }); return false; }
    finally { setBusy(false); }
  }
  async function reset() {
    if (!window.confirm("Reset this browser’s sample changes? This does not affect the storefront or any live data.")) return;
    setBusy(true);
    try {
      const response = await fetch("/api/admin-preview", { method: "DELETE" });
      if (!response.ok) throw new Error("Sample reset failed. Retry in a moment.");
      setNotice({ text: "Sample data reset for this browser.", error: false }); setRefresh(n => n + 1);
    } catch (failure) { setNotice({ text: (failure as Error).message, error: true }); }
    finally { setBusy(false); }
  }
  const work = { mutate, busy, role };
  return <div className="admin-app">
    <a className="skip-link" href="#admin-main">Skip to admin content</a>
    <aside className={`admin-sidebar ${menu ? "is-open" : ""}`}>
      <Link href={href("")} className="admin-brand" aria-label="F2 Labs operations"><Brand/><small>OPERATIONS</small></Link>
      <button id="admin-menu-toggle" className="admin-menu-button" aria-expanded={menu} aria-controls="admin-nav" onClick={() => setMenu(!menu)}>Workspace menu <span aria-hidden="true">{menu ? "−" : "+"}</span></button>
      <nav id="admin-nav" aria-label="Admin navigation" onKeyDown={event => { if (event.key === "Escape") { setMenu(false); document.getElementById("admin-menu-toggle")?.focus(); } }}>
        <p className="admin-nav-caption">WORKSPACE</p>
        {navigation.filter(n => can(role, n.permission)).map(n => <Link href={href(n.path)} key={n.path} onClick={() => setMenu(false)} aria-current={(path[0] ?? "") === n.path ? "page" : undefined}><NavIcon name={n.icon}/>{n.title}{n.path === "settings" && <span className="admin-nav-dot"/>}</Link>)}
      </nav>
      <div className="admin-sidebar-footer"><span className="admin-preview-dot"/> Fixture preview<p>Explore the workflow.<br/>No live data or payments.</p><Link href="/">View storefront ↗</Link></div>
    </aside>
    <div className="admin-body">
      <header className="admin-topbar"><div><span className="admin-environment">{environment}</span><span className="admin-topbar-context">F2 Labs / Operations</span></div><label className="admin-role">Preview role<select aria-label="Preview role" value={role} onChange={event => updateSearch({ role: event.target.value, page: "1" })}><option value="owner">Owner</option><option value="manager">Manager</option><option value="support">Support</option></select></label></header>
      <div className="admin-preview-banner"><strong>Admin preview</strong><span>Sample data · Role simulation, not staff sign-in · Changes expire after an hour of inactivity or server restart.</span></div>
      <main id="admin-main" className="admin-main" tabIndex={-1}>
        <div className="admin-heading"><div><div className="admin-breadcrumbs"><Link href={href("")}>Workspace</Link><span>/</span>{path[1] ? <><Link href={safeReturn}>{title}</Link><span>/</span><span>{path[1]}</span></> : <span>{title}</span>}</div><p className="admin-eyebrow">F2 LABS OPERATIONS</p><h1>{path[1] ?? (view === "overview" ? "A little order. More possibility." : title)}</h1><p>{view === "overview" ? "Your store at a glance. Know what needs your attention next." : view === "orders" ? "Follow each order from payment evidence to the customer’s door." : view === "products" ? "Shape the catalog. Review every detail before it goes live." : view === "inventory" ? "Every piece accounted for. Every adjustment has a reason." : view === "inquiries" ? "Good ideas start with a conversation." : view === "audit" ? "A traceable history of changes made in this sample workspace." : view === "staff" ? "Clear responsibilities. Verified access when services are connected." : "The inputs and service checks that stand between a preview and a live store."}</p></div><div className="admin-heading-actions">{path[1] ? <Link className="admin-button admin-button-secondary" href={safeReturn}>← Back to {title.toLowerCase()}</Link> : <button className="admin-button admin-button-secondary" onClick={() => setRefresh(n => n + 1)} disabled={busy}>↻ Refresh</button>}</div></div>
        {notice && <div className={`admin-notice ${notice.error ? "is-error" : ""}`} role={notice.error ? "alert" : "status"}>{notice.text}{notice.error && <button onClick={() => { setRefresh(n => n + 1); setNotice(null); }}>Reload newer version</button>}</div>}
        {!allowed ? <div className="admin-notice is-error" role="alert">This preview role does not have access to this workspace. <Link href={href("")}>Return to overview</Link></div> : loading ? <div className="admin-skeleton" aria-busy="true" role="status"><p>Loading sample workspace…</p><div/><div/><div/></div> : error ? <div className="admin-notice is-error" role="alert"><h2>Couldn’t load the workspace.</h2><p>{error}</p><button className="admin-button" onClick={() => setRefresh(n => n + 1)}>Retry workspace</button><Link className="admin-button admin-button-secondary" href={href(view)}>Clear filters</Link></div> : data ? <>
          {view === "overview" && <OverviewView data={data as Overview} href={href} update={updateSearch} role={role}/>}
          {view === "orders" && (path[1] ? <OrderDetail {...work} key={(data as { order: Order }).order.version} order={(data as { order: Order }).order}/> : <OrderList data={data as PageResult<OrderRow>} role={role} detailHref={detailHref} search={searchString} update={updateSearch}/>)}
          {view === "products" && (path[1] ? <ProductDetail {...work} key={(data as { product: AdminProduct }).product.version} data={data as { product: AdminProduct; variants: Stock[] }}/> : <ProductList data={data as PageResult<AdminProduct>} detailHref={detailHref} search={searchString} update={updateSearch}/>)}
          {view === "inventory" && <InventoryView {...work} data={data as PageResult<Stock> & { ledger: LedgerEntry[] }} search={searchString} update={updateSearch}/>}
          {view === "inquiries" && <InquiryView {...work} data={data as PageResult<Inquiry>} search={searchString} update={updateSearch}/>}
          {view === "audit" && <AuditView data={data as PageResult<AuditEvent>} update={updateSearch}/>}
          {view === "settings" && <ReadinessView data={data as ReadinessData}/>}
          {view === "staff" && <StaffView/>}
        </> : null}
        <footer className="admin-page-footer"><span>F2 Labs · Built with intention.</span><button onClick={reset} disabled={busy}>Reset sample changes</button></footer>
      </main>
    </div>
  </div>;
}

function OverviewView({ data, href, update, role }: { role: Role; data: Overview; href: (route: string, values?: Record<string, string>) => string; update: (values: Record<string, string>) => void }) {
  const financialLink = (event: string) => href("orders", { from: data.from, to: data.to, event });
  return <>
    <div className="admin-period"><span><span className="admin-live-dot"/> Updated {when(data.refreshedAt)} IST</span><form onSubmit={event => { event.preventDefault(); const f = new FormData(event.currentTarget); update({ from: String(f.get("from")), to: String(f.get("to")) }); }} key={`${data.from}-${data.to}`}><label>From<input type="date" name="from" defaultValue={data.from} required/></label><label>To<input type="date" name="to" defaultValue={data.to} required/></label><button className="admin-button admin-button-secondary">Apply dates</button></form></div>
    {data.metrics ? <div className="admin-metric-grid">{[
      ["Paid orders", String(data.metrics.paidOrders), "First captured in this period"],
      ["Captured collections", money(data.metrics.capturedPaise), "Includes charged tax and delivery"],
      ["Processed refunds", money(data.metrics.refundedPaise), "Processed in this event period"],
      ["Net collections", money(data.metrics.netPaise), "Captures less processed refunds"],
    ].map(([title, value, subtitle], i) => <Link href={financialLink(i < 2 ? "captures" : i === 2 ? "refunds" : "all")} className={`admin-metric ${i === 3 ? "admin-metric-dark" : ""}`} key={title}><div><span>{title}</span><span aria-hidden="true">↗</span></div><strong>{value}</strong><small>{subtitle}</small></Link>)}</div> : <div className="admin-support-welcome"><NavIcon name="inquiries"/><div><h2>Your support workspace.</h2><p>Order status and customer conversations, with the information needed to help.</p></div></div>}
    <p className="admin-footnote">Sample events · Asia/Kolkata · Inclusive calendar dates, midnight to midnight · Net collections can be negative and do not represent profit. Queue counts below are current across all dates.</p>
    <div className="admin-overview-grid"><Panel title="What needs attention" action={<span className="admin-subtle">CURRENT QUEUES</span>}><div className="admin-queues">{[
      ["orders", "Paid orders to fulfill", data.unfulfilled, "Ready for the next step", "needs_fulfillment"],
      ["inquiries", "New conversations", data.newInquiries, "A good place to start", "new"],
      ...(data.lowStock !== null ? [["inventory", "Low-stock variants", data.lowStock, "Available stock at 5 or fewer", "low"]] : []),
      ["orders", "Payment review", data.exceptions, "Investigate before fulfillment", "review"],
    ].map(([route, title, count, caption, status]) => <Link key={String(title)} href={href(String(route), { status: String(status) })}><div><strong>{title}</strong><small>{caption}</small></div><span>{count}</span><span aria-hidden="true">→</span></Link>)}</div></Panel><section className="admin-launch-card"><p className="admin-eyebrow">FROM PREVIEW TO PRODUCTION</p><h2>Make it real.<br/>When you’re ready.</h2><p>Connected data, staff MFA, approved products and a tested checkout come before launch.</p><div className="admin-launch-rule"/><span className="admin-badge admin-badge-review">Purchases disabled</span><p className="admin-footnote">This dashboard uses isolated sample records. No messages, payments or shipments are sent.</p>{can(role, "settings") && <Link className="admin-light-link" href={href("settings")}>Review launch checklist →</Link>}</section></div>
    <Panel title="Recent sample orders" action={<Link href={href("orders")}>View all orders →</Link>}><div className="admin-table-scroll" tabIndex={0} role="region" aria-label="Scrollable records"><table><thead><tr><th>Order</th><th>Customer</th><th>Payment</th><th>Fulfillment</th><th><span className="sr-only">Open</span></th></tr></thead><tbody>{data.recentOrders.map(order => <tr key={order.id}><td><Link className="admin-reference" href={href(`orders/${order.id}`)}>{order.id}</Link></td><td>{order.customer}</td><td><Badge value={order.payment}/></td><td><Badge value={order.fulfillment}/></td><td><Link href={href(`orders/${order.id}`)} aria-label={`Open ${order.id}`}>↗</Link></td></tr>)}</tbody></table></div></Panel>
  </>;
}
type FilterProps = { search: string; update: (values: Record<string, string>) => void };
function Filters({ search, update, options, placeholder }: FilterProps & { options: [string, string][]; placeholder: string }) {
  const values = new URLSearchParams(search);
  return <form className="admin-filters" key={search} onSubmit={event => { event.preventDefault(); const f = new FormData(event.currentTarget); update({ q: String(f.get("q")), status: String(f.get("status")), page: "1" }); }}><label><span className="sr-only">{placeholder}</span><input name="q" type="search" pattern={placeholder.includes("reference") ? "[A-Za-z0-9-]*" : undefined} title={placeholder.includes("reference") ? "Reference letters, numbers and hyphens only" : undefined} maxLength={80} defaultValue={values.get("q") ?? ""} placeholder={placeholder}/></label><label><span className="sr-only">Filter status</span><select name="status" defaultValue={values.get("status") ?? "all"}><option value="all">All statuses</option>{options.map(([value, title]) => <option key={value} value={value}>{title}</option>)}</select></label><button className="admin-button admin-button-secondary">Filter</button>{(values.has("q") || (values.get("status") && values.get("status") !== "all") || values.has("from")) && <button type="button" className="admin-reset-filter" onClick={() => update({ q: "", status: "", page: "", from: "", to: "", event: "" })}>Clear filters</button>}</form>;
}
function Pagination({ data, update }: { data: { page: number; pages: number; total: number }; update: (values: Record<string, string>) => void }) {
  return <nav className="admin-pagination" aria-label="List pages"><span>{data.total} records · Page {data.page} of {data.pages}</span><div><button className="admin-button admin-button-secondary" disabled={data.page <= 1} onClick={() => update({ page: String(data.page - 1) })}>← Previous</button><button className="admin-button admin-button-secondary" disabled={data.page >= data.pages} onClick={() => update({ page: String(data.page + 1) })}>Next →</button></div></nav>;
}
function OrderList({ data, role, detailHref, ...filter }: FilterProps & { data: PageResult<OrderRow>; role: Role; detailHref: (id: string) => string }) {
  return <Panel title="All sample orders" action={<span className="admin-subtle">REFERENCE SEARCH ONLY</span>}><Filters {...filter} placeholder="Search order reference" options={[["needs_fulfillment", "Paid: awaiting fulfillment"], ["unfulfilled", "Unfulfilled"], ["processing", "Processing"], ["packed", "Packed"], ["shipped", "Shipped"], ["delivered", "Delivered"], ["review", "Payment review"], ["captured", "Captured"]]}/>{!data.items.length ? <Empty>No orders match your filters. Try another reference or clear the filters.</Empty> : <div className="admin-table-scroll" tabIndex={0} role="region" aria-label="Scrollable records"><table><thead><tr><th>Order / date</th><th>Customer</th><th>Payment</th><th>Fulfillment</th>{can(role, "finance") && <th>Captured</th>}<th><span className="sr-only">Open order</span></th></tr></thead><tbody>{data.items.map(order => <tr key={order.id}><td><Link className="admin-reference" href={detailHref(order.id)}>{order.id}</Link><small>{when(order.createdAt)} IST</small></td><td>{order.customer}</td><td><Badge value={order.payment}/></td><td><Badge value={order.fulfillment}/></td>{can(role, "finance") && <td className="admin-numeric">{money(order.capturedPaise ?? 0)}</td>}<td><Link className="admin-row-link" href={detailHref(order.id)} aria-label={`Open ${order.id}`}>Open ↗</Link></td></tr>)}</tbody></table></div>}<Pagination data={data} update={filter.update}/></Panel>;
}
function OrderDetail({ order, mutate, busy, role }: WorkProps & { order: Order }) {
  const next: Record<Fulfillment, Fulfillment | null> = { unfulfilled: "processing", processing: "packed", packed: "shipped", shipped: "delivered", delivered: null };
  const state = next[order.fulfillment];
  const subtotal = order.items.reduce((sum, item) => sum + item.quantity * item.unitPaise, 0);
  return <div className="admin-detail-grid"><div><Panel title="Purchased items" action={<Badge value={order.payment}/>}><ul className="admin-items">{order.items.map(item => <li key={item.sku}><span className="admin-item-icon"><NavIcon name="products"/></span><div><strong>{item.name}</strong><small>{item.sku} · Quantity {item.quantity}</small>{item.personalization && <small>Personalization: {item.personalization}</small>}</div><strong>{money(item.quantity * item.unitPaise)}</strong></li>)}</ul><dl className="admin-totals"><div><dt>Items</dt><dd>{money(subtotal)}</dd></div><div><dt>Sample delivery / tax</dt><dd>{money(order.deliveryPaise)} / {money(order.taxPaise)}</dd></div><div><dt>Purchase total</dt><dd>{money(subtotal + order.deliveryPaise + order.taxPaise)}</dd></div><div><dt>Captured evidence</dt><dd>{money(order.capturedPaise)}</dd></div></dl><p className="admin-panel-note">Immutable sample purchase snapshot. Editing a draft product does not change this order. Sample fees are not approved business rules.</p></Panel><Panel title="Order timeline"><ol className="admin-timeline">{order.timeline.map((event, i) => <li key={`${event.at}-${i}`}><span/><div><strong>{event.label}</strong><small>{when(event.at)} IST</small></div></li>)}</ol></Panel><Panel title="Internal notes"><p className="admin-panel-note">For staff context only. Use sample text; do not enter customer information.</p>{order.notes.map((note, i) => <article className="admin-note" key={i}><p>{note.text}</p><small>{note.actor} · {when(note.at)} IST</small></article>)}<form className="admin-form" onSubmit={async event => { event.preventDefault(); const f = new FormData(event.currentTarget); await mutate({ action: "order.note", id: order.id, version: order.version, note: String(f.get("note")) }); }}><fieldset disabled={busy}><label>Add internal note<textarea name="note" required minLength={3} maxLength={1000} rows={3}/></label><button className="admin-button">Save sample note</button></fieldset></form></Panel></div><div><Panel title="Fulfillment"><div className="admin-panel-content"><Badge value={order.fulfillment}/>{can(role, "fulfillment") ? state && order.payment === "captured" && !order.held && !order.cancelled ? <form className="admin-form admin-form-flush" onSubmit={async event => { event.preventDefault(); const f = new FormData(event.currentTarget); await mutate({ action: "order.transition", id: order.id, version: order.version, state, carrier: String(f.get("carrier") ?? ""), tracking: String(f.get("tracking") ?? "") }); }}><fieldset disabled={busy}>{state === "shipped" && <><label>Courier name<input name="carrier" required minLength={2} maxLength={80}/></label><label>HTTPS tracking URL<input name="tracking" type="url" required maxLength={400} placeholder="https://courier.example/track/…"/></label></>}<p>Move this sample order to <strong>{state}</strong>.</p><button className="admin-button">Mark as {state}</button></fieldset></form> : <p className="admin-footnote">{state ? "Payment review, unpaid or held orders cannot proceed to fulfillment." : "Fulfillment complete."}</p> : <p className="admin-footnote">Support can review status and add notes. Fulfillment requires Manager or Owner permission.</p>}{order.shipment && <p className="admin-footnote">{order.shipment.carrier}<br/><a href={order.shipment.tracking} target="_blank" rel="noreferrer">Open tracking ↗</a></p>}</div></Panel><Panel title="Customer context"><div className="admin-panel-content"><strong>{order.customer}</strong><p>{order.contact}</p><p className="admin-footnote">Fictional sample customer. No real address or customer record is loaded.</p></div></Panel><Panel title="Refunds & cancellations"><p className="admin-panel-note">Provider refund, cancellation and return workflows require connected persistence, verified staff MFA and approved policies. No financial action is available in this preview.</p></Panel></div></div>;
}
function ProductList({ data, detailHref, ...filter }: FilterProps & { data: PageResult<AdminProduct>; detailHref: (id: string) => string }) {
  return <Panel title="Concept catalog" action={<span className="admin-subtle">PREVIEW DRAFTS ONLY</span>}><Filters {...filter} placeholder="Search product or slug" options={[["concept", "Concept"], ["draft", "Draft"]]}/>{!data.items.length ? <Empty>No products match your filters.</Empty> : <div className="admin-table-scroll" tabIndex={0} role="region" aria-label="Scrollable records"><table><thead><tr><th>Product</th><th>Collection</th><th>Status</th><th>Base price</th><th><span className="sr-only">Edit</span></th></tr></thead><tbody>{data.items.map(product => <tr key={product.id}><td><Link href={detailHref(product.id)} className="admin-product-cell"><Image src={product.image} alt="" width={52} height={58}/><span><strong>{product.name}</strong><small>{product.variantIds.length} variants · revision {product.version}</small></span></Link></td><td className="admin-capitalize">{product.category}</td><td><Badge value={product.status}/></td><td>{money(product.pricePaise)}</td><td><Link className="admin-row-link" href={detailHref(product.id)}>Edit draft ↗</Link></td></tr>)}</tbody></table></div>}<Pagination data={data} update={filter.update}/></Panel>;
}
function ProductDetail({ data: { product, variants }, mutate, busy }: WorkProps & { data: { product: AdminProduct; variants: Stock[] } }) {
  return <div className="admin-detail-grid"><Panel title="Product draft" action={<Badge value={product.status}/>}><form className="admin-form" onSubmit={async event => { event.preventDefault(); const f = new FormData(event.currentTarget); await mutate({ action: "product.save", id: product.id, version: product.version, name: String(f.get("name")), summary: String(f.get("summary")), pricePaise: Math.round(Number(f.get("price")) * 100) }); }}><fieldset disabled={busy}><label>Product name<input name="name" required minLength={3} maxLength={100} defaultValue={product.name}/></label><label>Summary<textarea name="summary" required minLength={10} maxLength={300} rows={4} defaultValue={product.summary}/></label><label>Base price (INR)<input name="price" type="number" min={1} max={1000000} step="0.01" required defaultValue={(product.pricePaise / 100).toFixed(2)}/></label><p className="admin-footnote">Stable slug: /products/{product.slug} · Revision {product.version}</p><button className="admin-button">Save sample draft</button></fieldset></form></Panel><div><Panel title="Publication checklist"><Image className="admin-product-preview" src={product.image} alt={`${product.name} concept render`} width={600} height={650}/><ul className="admin-checklist"><li><span>○</span> Real SKU specifications need approval</li><li><span>○</span> Accurate product media needs approval</li><li><span>○</span> Connected catalog adapter is pending</li></ul><p className="admin-panel-note">Draft edits stay in this admin preview. Publication and media uploads remain unavailable until the connected workflow is verified.</p></Panel><Panel title="Variants"><ul className="admin-simple-list">{variants.map(v => <li key={v.id}><div><strong>{v.finish}</strong><small>{v.sku}</small></div><span>{v.onHand - v.reserved} available</span></li>)}</ul></Panel></div></div>;
}
function InventoryView({ data, mutate, busy, ...filter }: WorkProps & FilterProps & { data: PageResult<Stock> & { ledger: LedgerEntry[] } }) {
  return <><Panel title="Stock by SKU"><Filters {...filter} placeholder="Search SKU or product" options={[["low", "Low stock (≤5 available)"]]}/>{!data.items.length ? <Empty>No stock records match your filters.</Empty> : <div className="admin-table-scroll" tabIndex={0} role="region" aria-label="Scrollable records"><table><thead><tr><th>SKU / finish</th><th>On hand</th><th>Reserved</th><th>Available</th><th>Adjust</th></tr></thead><tbody>{data.items.map(stock => <tr key={`${stock.id}-${stock.version}`}><td><strong>{stock.product}</strong><small>{stock.sku} · {stock.finish}</small></td><td>{stock.onHand}</td><td>{stock.reserved}</td><td><span className={stock.onHand - stock.reserved <= 5 ? "admin-stock-low" : ""}>{stock.onHand - stock.reserved}</span></td><td><details className="admin-adjust"><summary>Adjust stock</summary><form className="admin-form admin-form-flush" onSubmit={async event => { event.preventDefault(); const f = new FormData(event.currentTarget); await mutate({ action: "inventory.adjust", id: stock.id, version: stock.version, delta: Number(f.get("delta")), reason: String(f.get("reason")) }); }}><fieldset disabled={busy}><label>Quantity change<input name="delta" type="number" min={-10000} max={10000} step={1} required placeholder="e.g. 3 or -2"/></label><label>Adjustment reason<input name="reason" required minLength={5} maxLength={240}/></label><button className="admin-button">Save adjustment</button></fieldset></form></details></td></tr>)}</tbody></table></div>}<Pagination data={data} update={filter.update}/></Panel><Panel title="Recent sample adjustments">{!data.ledger.length ? <p className="admin-panel-note">No adjustments yet. A saved change records the SKU, reason, actor, delta and resulting balance. Reserved quantities stay protected.</p> : <div className="admin-table-scroll" tabIndex={0} role="region" aria-label="Scrollable records"><table><thead><tr><th>SKU / time</th><th>Change</th><th>Balance</th><th>Reason / actor</th></tr></thead><tbody>{data.ledger.map(entry => <tr key={entry.id}><td>{entry.sku}<small>{when(entry.at)} IST</small></td><td>{entry.delta > 0 ? "+" : ""}{entry.delta}</td><td>{entry.balance}</td><td>{entry.reason}<small>{entry.actor}</small></td></tr>)}</tbody></table></div>}</Panel></>;
}
function InquiryView({ data, mutate, busy, ...filter }: WorkProps & FilterProps & { data: PageResult<Inquiry> }) {
  return <Panel title="Sample conversations"><Filters {...filter} placeholder="Search inquiry reference" options={[["new", "New"], ["in_progress", "In progress"], ["responded", "Responded"], ["closed", "Closed"]]}/>{!data.items.length ? <Empty>No inquiries match your filters.</Empty> : <div className="admin-inquiry-list">{data.items.map(inquiry => <details key={`${inquiry.id}-${inquiry.version}`}><summary><div><span className="admin-reference">{inquiry.id} <span className="admin-inquiry-type">{inquiry.type}</span></span><h3>{inquiry.subject}</h3><small>{inquiry.customer} · {when(inquiry.createdAt)} IST</small></div><Badge value={inquiry.status}/><span aria-hidden="true">+</span></summary><div className="admin-inquiry-body"><p className="admin-footnote">Sample brief. A requested quantity or date does not create an order, reserve stock, or guarantee delivery.</p>{inquiry.notes.map((note, i) => <article className="admin-note" key={i}><p>{note.text}</p><small>{note.actor} · {when(note.at)} IST</small></article>)}<form className="admin-form admin-form-flush" onSubmit={async event => { event.preventDefault(); const f = new FormData(event.currentTarget); await mutate({ action: "inquiry.update", id: inquiry.id, version: inquiry.version, status: String(f.get("status")) as Inquiry["status"], assignee: String(f.get("assignee")) as Inquiry["assignee"], note: String(f.get("note")) }); }}><fieldset disabled={busy}><div className="admin-form-row"><label>Status<select name="status" aria-label="Inquiry status" defaultValue={inquiry.status}><option value="new">New</option><option value="in_progress">In progress</option><option value="responded">Responded</option><option value="closed">Closed</option></select></label><label>Assignee<select name="assignee" aria-label="Inquiry assignee" defaultValue={inquiry.assignee}><option value="unassigned">Unassigned</option><option value="owner">Owner</option><option value="manager">Manager</option><option value="support">Support</option></select></label></div><label>Internal follow-up note<textarea name="note" rows={3} minLength={3} maxLength={1000} required/></label><button className="admin-button">Save sample follow-up</button></fieldset></form></div></details>)}</div>}<Pagination data={data} update={filter.update}/></Panel>;
}
function AuditView({ data, update }: { data: PageResult<AuditEvent>; update: FilterProps["update"] }) {
  return <Panel title="Sample audit history" action={<span className="admin-subtle">APPEND ONLY IN PREVIEW SESSION</span>}>{!data.items.length ? <Empty>Save a product draft, add an order note, or adjust sample stock to see the activity trail.</Empty> : <div className="admin-table-scroll" tabIndex={0} role="region" aria-label="Scrollable records"><table><thead><tr><th>Time</th><th>Actor</th><th>Action / target</th><th>Result / reference</th></tr></thead><tbody>{data.items.map(event => <tr key={event.id}><td>{when(event.at)} IST</td><td className="admin-capitalize">{event.actor}</td><td>{event.action}<small>{event.target}</small></td><td><Badge value={event.result}/><small className="admin-correlation">{event.correlation}</small></td></tr>)}</tbody></table></div>}<Pagination data={data} update={update}/></Panel>;
}
type ReadinessData = { readiness: { ready: boolean; blockers: string[] }; inputs: { key: string; label: string; owner: string; approval: LaunchApproval | null }[] };
function ReadinessView({ data }: { data: ReadinessData }) {
  return <><div className="admin-readiness-summary"><div><p className="admin-eyebrow">RELEASE GATE</p><h2>Preview ready.<br/>Commerce pending.</h2><p>The listening server and passing local tests do not establish production readiness.</p></div><Badge value="review"/></div><div className="admin-detail-grid"><Panel title="Business launch inputs"><ul className="admin-readiness-list">{data.inputs.map(input => <li key={input.key}><span aria-hidden="true">{input.approval ? "✓" : "○"}</span><div><strong>{input.label}</strong><small>Review owner: {input.owner}</small></div><Badge value={input.approval ? "approved" : "pending"}/></li>)}</ul></Panel><div><Panel title="Current release blockers"><ul className="admin-checklist">{data.readiness.blockers.map(blocker => <li key={blocker}><span>○</span>{blocker}</li>)}</ul></Panel><Panel title="Purchases disabled"><p className="admin-panel-note">No live adapter is enabled. Real purchasing also requires the connected service checks, approved settings and recorded Owner launch approval. This screen cannot activate commerce.</p></Panel></div></div></>;
}
function StaffView() {
  return <><div className="admin-notice"><strong>Staff sign-in is not connected.</strong><p>The role selector demonstrates permissions. It does not authenticate a person or establish MFA. Invitations, role changes and recovery remain unavailable.</p></div><div className="admin-role-grid">{(["owner", "manager", "support"] as Role[]).map(role => <Panel title={label(role)} key={role}><ul className="admin-checklist">{rolePermissions[role].map(permission => <li key={permission}><span>✓</span>{label(permission)}</li>)}</ul></Panel>)}</div><Panel title="Before staff onboarding"><ol className="admin-onboarding"><li>Connect the isolated Auth project and apply reviewed staff policies.</li><li>Bootstrap the first Owner using a specific verified Auth user ID.</li><li>Require MFA enrollment and verification before operational access.</li><li>Verify fresh MFA for elevated actions, next-request revocation and last-Owner protection.</li><li>Test permissions through the server and database, then record recovery evidence.</li></ol></Panel></>;
}
