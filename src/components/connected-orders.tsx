import { OrderSnapshotImage as Image } from "./order-snapshot-image";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireAccount } from "@/lib/supabase/session";
import { isUuid } from "@/lib/checkout-rules";
import { formatInr } from "@/lib/money";
import { cacheLife, cacheTag } from "next/cache";
import { OrderActions } from "./order-actions";
import { CustomerOrderOperations } from "./customer-order-operations";
import "./orders.css";
const when = (value: string) => new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(new Date(value));
const states: Record<string, string> = { pending: "Awaiting payment", authorized: "Confirming payment", paid: "Payment captured", failed: "Payment not completed", expired: "Unpaid checkout expired", payment_received_review: "Payment received · review needed" };

type OrdersProps = { page?: number; id?: string; confirmation?: boolean };

async function CachedOrderHistory({ page }: { page?: number }) {
  "use cache: private";
  cacheLife({ stale: 60, revalidate: 1, expire: 300 });
  return readConnectedOrders({ page });
}

export async function ConnectedOrders(props: OrdersProps) {
  return !props.id && !props.confirmation ? <CachedOrderHistory page={props.page}/> : readConnectedOrders(props);
}

async function readConnectedOrders({ page = 1, id, confirmation = false }: OrdersProps) {
  const { user, client } = await requireAccount(id && isUuid(id) ? `/account/orders/${id}` : "/account/orders");
  if (confirmation && !id) redirect("/account/orders");
  if (!id) {
    cacheTag(`account-${user.id}`);
    const current = Number.isSafeInteger(page) && page > 0 && page <= 1000 ? page : 1;
    const result = await client.from("orders").select("id,reference,total_paise,payment_mode,payment_state,fulfillment_state,created_at", { count: "exact" }).eq("user_id", user.id).order("created_at", { ascending: false }).order("id").range((current - 1) * 20, current * 20 - 1);
    if (result.error) throw new Error("Your order history could not be loaded.");
    return <div className="orders-page"><h2>Order history</h2><p className="orders-test-label">Your checkouts and payment status. Test Mode orders are labelled.</p>{result.data.length ? <div className="customer-order-list">{result.data.map(order => <Link href={`/account/orders/${order.id}`} key={order.id}><div><strong>{order.reference}</strong><small>{when(order.created_at)} IST</small></div><span className={`order-state order-state-${order.payment_state}`}>{order.payment_mode === "test" ? "Test ? " : ""}{states[order.payment_state] ?? "Status pending"}</span><strong>{formatInr(order.total_paise)}</strong><span aria-hidden="true">↗</span></Link>)}</div> : <div className="empty-state"><h3>Your first piece is still ahead.</h3><p>Completed and pending checkouts will appear here.</p><Link href="/collections" className="button">Explore the collection</Link></div>}<nav className="orders-pagination" aria-label="Order history pages">{current > 1 && <Link href={`/account/orders?page=${current - 1}`}>Previous page</Link>}<span>Page {current}</span>{current * 20 < (result.count ?? 0) && <Link href={`/account/orders?page=${current + 1}`}>Next page</Link>}</nav></div>;
  }
  if (!isUuid(id)) notFound();
  const [record, items] = await Promise.all([client.from("orders").select("id,reference,payment_mode,payment_state,fulfillment_state,total_paise,subtotal_paise,shipping_paise,tax_paise,tax_mode,delivery_snapshot,created_at,paid_at,expires_at").eq("id", id).eq("user_id", user.id).maybeSingle(), client.from("order_items").select("id,product_name,variant_name,personalization,quantity,unit_paise,total_paise,image").eq("order_id", id).order("id")]);
  if (record.error || items.error) throw new Error("Your order details could not be loaded.");
  if (!record.data) notFound();
  const order = record.data;
  const [operation, resolutionRequests, refundStatus] = await Promise.all([client.from("order_operations").select("state,cancellation_state,carrier,tracking_reference,tracking_url").eq("order_id", id).maybeSingle(), client.from("order_resolution_requests").select("id,kind,state").eq("order_id", id).order("created_at"), client.rpc("customer_refund_status", { order_ref: id })]);
  if (operation.error || resolutionRequests.error || refundStatus.error) throw new Error("Your order updates could not be loaded.");
  const address = order.delivery_snapshot as Record<string, string>;
  const title = order.payment_state === "paid" ? order.payment_mode === "test" ? "Your test payment is verified." : "Your payment is verified." : order.payment_state === "payment_received_review" ? "Payment received. A review is needed." : ["expired", "failed"].includes(order.payment_state) ? "This checkout is unpaid." : "We’re checking your payment.";
  return <main className="wrap editorial section orders-page"><Link href="/account/orders" className="text-link">← Your order history</Link><div className="order-heading"><p className="kicker">F2 Labs / {order.reference}</p><h1>{title}</h1>{order.payment_mode === "test" && <p className="orders-test-label">Razorpay Test Mode · No real money charged · No real fulfillment is scheduled</p>}<span className={`order-state order-state-${order.payment_state}`}>{states[order.payment_state]}</span></div>
    {order.payment_state === "payment_received_review" && <p className="checkout-message">We received the payment, but availability needs review before fulfillment can be confirmed. Please do not pay again. Contact us with reference {order.reference}.</p>}
    {["pending", "authorized"].includes(order.payment_state) && <p className="checkout-message">This is not a paid confirmation. Your selected stock is held until {when(order.expires_at)} IST. We confirm payment only after capture is verified.</p>}
    <CustomerOrderOperations id={id} paymentState={order.payment_state} paymentMode={order.payment_mode} operation={operation.data} requests={resolutionRequests.data} refunds={refundStatus.data as { id: string; amountPaise: number; state: string }[]}/>
    <div className="order-detail-grid"><section><h2>Your purchased configuration</h2>{items.data.map(item => <article className="order-snapshot-item" key={item.id}><Image src={item.image} alt={item.product_name} width={88} height={98}/><div><h3>{item.product_name}</h3><p>{item.variant_name}{item.personalization ? ` · “${item.personalization}”` : ""}</p><p>{item.quantity} × {formatInr(item.unit_paise)}</p></div><strong>{formatInr(item.total_paise)}</strong></article>)}<p className="concept-note">These details are saved with this checkout and do not change when the catalog changes.</p><OrderActions id={order.id} state={order.payment_state}/></section><aside><div className="order-panel"><h2>Order summary</h2><dl><div><dt>Items</dt><dd>{formatInr(order.subtotal_paise)}</dd></div><div><dt>Delivery</dt><dd>{formatInr(order.shipping_paise)}</dd></div><div><dt>{order.tax_mode === "inclusive" ? "Tax included" : "Tax"}</dt><dd>{formatInr(order.tax_paise)}</dd></div><div><dt>Total</dt><dd>{formatInr(order.total_paise)}</dd></div></dl><p>Created {when(order.created_at)} IST{order.paid_at ? <><br/>Payment received {when(order.paid_at)} IST</> : null}</p></div><div className="order-panel"><h2>Delivery details</h2><p>{address.recipient_name}<br/>{address.address_line_1}<br/>{address.address_line_2}<br/>{address.city}, {address.region} {address.postal_code}<br/>{address.phone}</p></div></aside></div>
  </main>;
}
