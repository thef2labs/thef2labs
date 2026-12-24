"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useCart } from "./store-provider";
import { useHydrated } from "@/lib/use-hydrated";
import { formatInr } from "@/lib/money";
import type { CheckoutQuote, CheckoutStatus } from "@/lib/checkout-rules";
import { loadRazorpay, type RazorpayResult } from "@/lib/razorpay-browser";
import { Icon } from "./icon";
import "./checkout.css";
import { ShippingNote } from "./shipping-note";
import { shippingForSubtotal, type ShippingPolicy } from "@/lib/shipping";
import { createStatusPoller } from "@/lib/status-poller";

type Address = { id: string; label: string; recipient_name: string; phone: string; address_line_1: string; address_line_2: string | null; city: string; region: string; postal_code: string; country_code: string };
type Props = { email: string; paymentMode: string; profile: { full_name: string; phone: string | null } | null; addresses: Address[]; resume?: { order: CheckoutStatus; quote: CheckoutQuote }; shippingPolicy?: ShippingPolicy | null };
async function api(path: string, body?: object, method = "POST", signal?: AbortSignal) {
  const response = await fetch(path, { method, cache: "no-store", signal, headers: { "Content-Type": "application/json" }, ...(body ? { body: JSON.stringify(body) } : {}) });
  const result = await response.json();
  if (response.status === 401) { window.location.assign(new URL("/account/login?returnTo=%2Fcheckout", window.location.origin).href); throw new Error("Sign in again to continue."); }
  if (!response.ok) throw Object.assign(new Error(result.error || "The request could not be completed. Please retry."), { status: response.status });
  return result;
}
export function CheckoutForm({ email, paymentMode, profile, addresses, resume, shippingPolicy }: Props) {
  const { lines, subtotal, ready, consume } = useCart(); const hydrated = useHydrated();
  const first = addresses[0];
  const [delivery, setDelivery] = useState({ label: first?.label ?? "Home", recipient_name: first?.recipient_name ?? profile?.full_name ?? "", phone: first?.phone ?? profile?.phone ?? "", address_line_1: first?.address_line_1 ?? "", address_line_2: first?.address_line_2 ?? "", city: first?.city ?? "", region: first?.region ?? "", postal_code: first?.postal_code ?? "", country_code: "IN" });
  const [quote, setQuote] = useState<CheckoutQuote | null>(resume?.quote ?? null);
  const [order, setOrder] = useState<CheckoutStatus | null>(resume?.order ?? null);
  const [quotedCart, setQuotedCart] = useState("");
  const [busy, setBusy] = useState(false); const [message, setMessage] = useState("");
  const completed = useRef<string | null>(null);
  const reviewing = useRef(false);
  const poller = useRef<ReturnType<typeof createStatusPoller> | null>(null);
  const [statusMessage, setStatusMessage] = useState("");
  const [checkingStatus, setCheckingStatus] = useState(false);
  const cart = lines.map(({ slug, variantId, text, quantity }) => ({ slug, variantId, text, quantity }));
  const cartKey = JSON.stringify(cart);
  const changed = !resume && !!quote && cartKey !== quotedCart;
  const complete = useCallback((status: CheckoutStatus, items: CheckoutQuote["items"]) => {
    if (status.paymentState !== "paid" || completed.current === status.id) return;
    completed.current = status.id;
    consume(items);
    window.location.assign(new URL(`/checkout/confirmation?order=${status.id}`, window.location.origin).href);
  }, [consume]);
  const orderId = order?.id, orderState = order?.paymentState;
  useEffect(() => {
    if (!orderId || !quote || !orderState || !["pending", "authorized"].includes(orderState)) return;
    const current = createStatusPoller<{ order: CheckoutStatus }>({
      intervalMs: 4000,
      maxAttempts: 30,
      read: (signal, manual) => api(`/api/checkout/orders/${orderId}${manual ? "" : "?snapshot=1"}`, undefined, "GET", signal),
      receive: result => { setStatusMessage(""); setOrder(result.order); complete(result.order, quote.items); return ["pending", "authorized"].includes(result.order.paymentState); },
      failure: () => setStatusMessage("Connection interrupted. Your checkout is saved. Check its status before trying another payment."),
      exhausted: () => setStatusMessage("Automatic status checks have paused. Use Check checkout status or contact F2 Labs with your checkout reference."),
    });
    poller.current = current;
    return () => { current.stop(); if (poller.current === current) poller.current = null; };
  }, [orderId, orderState, quote, complete]);
  async function checkStatus() {
    if (checkingStatus || !poller.current) return;
    setCheckingStatus(true);
    try { await poller.current.check(); } finally { setCheckingStatus(false); }
  }
  async function review() {
    if (reviewing.current || busy) return;
    reviewing.current = true;
    setBusy(true); setMessage("");
    try { const result = await api("/api/checkout/quote", { cart, delivery }); setQuote(result.quote); setQuotedCart(cartKey); }
    catch (error) { setMessage((error as Error).message); }
    finally { reviewing.current = false; setBusy(false); }
  }
  async function pay() {
    if (!quote || changed) return;
    setBusy(true); setMessage("");
    try {
      let current = order;
      if (!current) { const result = await api("/api/checkout/orders", { cart, delivery, attemptId: quote.attemptId, quoteToken: quote.token }); current = result.order; setOrder(current); }
      else { const result = await api(`/api/checkout/orders/${current.id}`, undefined, "GET"); current = result.order; setOrder(current); }
      if (!current) throw new Error("Checkout could not be started. Please retry.");
      if (current.paymentState === "paid") { complete(current, quote.items); return; }
      if (current.paymentState === "payment_received_review") { setMessage("Payment was received and needs review. Please do not pay again."); setBusy(false); return; }
      if (current.paymentState === "authorized") { setMessage("Your payment is authorized and awaiting capture. Please do not pay again while we confirm it."); setBusy(false); return; }
      if (!current.keyId) throw new Error("This checkout uses a different payment mode. Contact the store to check its status.");
      if (!current.providerOrderId) { setMessage("We’re confirming your checkout with Razorpay. Check the order status before retrying."); setBusy(false); return; }
      if (current.paymentState === "expired" || Date.parse(current.expiresAt) <= Date.now()) throw new Error("This reservation expired. Start again to review current stock.");
      await loadRazorpay();
      const orderId = current.id;
      const Razorpay = window.Razorpay;
      if (!Razorpay) throw new Error("The payment window is unavailable. Please retry.");
      const checkout = new Razorpay({ key: current.keyId, amount: current.totalPaise, currency: current.currency, name: "F2 Labs", description: `${current.paymentMode === "test" ? "Test checkout" : "Order"} ${current.reference}`, order_id: current.providerOrderId,
        prefill: { name: (resume?.quote.delivery ?? delivery).recipient_name, email, contact: (resume?.quote.delivery ?? delivery).phone }, theme: { color: "#1c3327" },
        handler: (result: RazorpayResult) => { void (async () => {
          setBusy(true); setMessage("Confirming payment with Razorpay…");
          try { const verified = await api(`/api/checkout/orders/${orderId}/verify`, result); setOrder(verified.order); complete(verified.order, quote.items); if (verified.order.paymentState !== "paid") setMessage("Your payment is still being confirmed. Please do not pay again while we check."); }
          catch (error) { setMessage((error as Error).message + " You can check the order status below."); }
          finally { setBusy(false); }
        })(); },
        modal: { ondismiss: () => { setBusy(false); setMessage("The payment window closed. Your cart and delivery details are still here. Retry this checkout or cancel its reservation below."); } },
      });
      checkout.on("payment.failed", () => setMessage("The payment did not complete. You can retry in the payment window; no paid order has been confirmed."));
      checkout.open();
    } catch (error) {
      setMessage((error as Error).message);
      if ((error as { status?: number }).status === 409) { await api("/api/checkout/attempt").catch(() => {}); setQuote(null); setOrder(null); }
      setBusy(false);
    }
  }
  async function restart() {
    setBusy(true); setMessage("");
    try { if (order && ["pending", "authorized"].includes(order.paymentState)) { const result = await api(`/api/checkout/orders/${order.id}`, undefined, "DELETE"); if (result.order.paymentState === "paid" && quote) { complete(result.order, quote.items); return; } } await api("/api/checkout/attempt"); if (resume) window.location.assign(new URL("/checkout", window.location.origin).href); else { setOrder(null); setQuote(null); setMessage("Review the current total to start another checkout."); } }
    catch (error) { setMessage((error as Error).message); } finally { setBusy(false); }
  }
  if (ready && !lines.length && !resume) return <main className="wrap section"><h1>Your cart is ready for a new idea.</h1><p>Add a piece before starting checkout. Existing checkouts remain in your order history.</p><div className="actions"><Link className="button" href="/collections">Explore the collection</Link><Link className="text-link" href="/account/orders">View order history</Link></div></main>;
  const terminal = order && ["paid", "payment_received_review", "expired"].includes(order.paymentState);
  return <main className="wrap editorial checkout-page"><div className="page-heading"><p className="kicker">F2 Labs / Secure checkout</p><h1>A few details.<br/>Then, your next piece.</h1><p className="lede">{paymentMode === "test" ? "Razorpay Test Mode. No real money is charged." : "Pay securely with Razorpay."}</p></div>
    <div className="real-checkout-grid"><section className="checkout-delivery"><h2>{resume ? "Your reserved checkout" : "Where should it go?"}</h2><p className="muted">Signed in as {email}</p>
      {resume ? <div className="checkout-address-snapshot"><p>{quote?.delivery.recipient_name}<br/>{quote?.delivery.address_line_1}<br/>{quote?.delivery.address_line_2}<br/>{quote?.delivery.city}, {quote?.delivery.region} {quote?.delivery.postal_code}<br/>{quote?.delivery.phone}</p><p>To change these details, cancel this reservation and start a new checkout.</p></div> : <form method="post" className="form-grid" aria-busy={busy} onSubmit={event => { event.preventDefault(); void review(); }}>
        <fieldset disabled={!hydrated || busy || !!order}>
          {addresses.length > 0 && <label className="field">Use a saved address<select defaultValue={first?.id} onChange={event => { const address = addresses.find(value => value.id === event.target.value); if (address) { setDelivery({ ...address, address_line_2: address.address_line_2 ?? "", country_code: "IN" }); setQuote(null); } }}><option value="">Enter another address</option>{addresses.map(address => <option value={address.id} key={address.id}>{address.label} · {address.city}</option>)}</select></label>}
          {([ ["recipient_name", "Recipient name", "name"], ["phone", "Indian mobile number", "tel"], ["address_line_1", "Street address", "address-line1"], ["address_line_2", "Address line 2 (optional)", "address-line2"], ["city", "City", "address-level2"], ["region", "State", "address-level1"], ["postal_code", "PIN code", "postal-code"] ] as const).map(([name, label, autoComplete]) => <label className="field" key={name}>{label}<input name={name} value={delivery[name]} onChange={event => { setDelivery({ ...delivery, [name]: event.target.value }); setQuote(null); }} autoComplete={autoComplete} required={name !== "address_line_2"} maxLength={name === "phone" ? 10 : name === "postal_code" ? 6 : name.startsWith("address") ? 200 : 100} pattern={name === "phone" ? "[6-9][0-9]{9}" : name === "postal_code" ? "[1-9][0-9]{5}" : undefined} inputMode={name === "phone" || name === "postal_code" ? "numeric" : undefined}/></label>)}
        </fieldset>
        {!order && <button className="button" disabled={!hydrated || !ready || busy}>{busy ? "Calculating total…" : "Review the total"}</button>}
      </form>}
      {order && <p className="checkout-order-reference">Checkout {order.reference} · <Link href={`/account/orders/${order.id}`}>View order status</Link></p>}
      {message && <p role="status" className="checkout-message">{message}</p>}
      {statusMessage && <p role="status" className="checkout-message">{statusMessage}</p>}
      {order && <button type="button" className="text-link" disabled={busy || order.paymentState === "payment_received_review"} onClick={() => void restart()}>{order.paymentState === "paid" ? "Start another order" : "Cancel this checkout and start again"}</button>}
    </section>
    <aside className="checkout-review"><p className="kicker">Your selection</p><h2>Good things, gathered.</h2>{quote ? <><div className="checkout-item-list">{quote.items.map(item => <article key={`${item.variantId}:${item.personalization}`}><Image src={item.image} alt={item.name} width={64} height={74}/><div><strong>{item.name}</strong><small>{item.variantName}{item.personalization ? ` · “${item.personalization}”` : ""}</small><small>{item.quantity} × {formatInr(item.unitPaise)}</small></div><span>{formatInr(item.totalPaise)}</span></article>)}</div>
      <dl className="checkout-totals"><div><dt>Items</dt><dd>{formatInr(quote.subtotalPaise)}</dd></div><div><dt>Shipping</dt><dd>{quote.shippingPaise === 0 ? "Free" : formatInr(quote.shippingPaise)}</dd></div><div><dt>{quote.taxMode === "inclusive" ? "Tax included" : "Tax"}</dt><dd>{formatInr(quote.taxPaise)}</dd></div><div className="checkout-grand-total"><dt>Total</dt><dd>{formatInr(quote.totalPaise)}</dd></div></dl>
      <ShippingNote policy={quote.rules}/>
      {quote.rules.kind === "development-test" && <p className="checkout-test-note">Development test settings: delivery and tax values are placeholders for this test checkout.</p>}
      {changed && <p role="status" className="error">Your cart changed. Review the updated total before paying.</p>}
      {terminal ? <div className="checkout-terminal"><p>{order.paymentState === "paid" ? "This checkout has already been paid. You do not need to pay again." : order.paymentState === "payment_received_review" ? "Payment received. We need to review availability before confirming fulfillment. Please do not pay again." : "This reservation expired. Review current stock before trying again."}</p><Link className="button full" href={`/account/orders/${order.id}`}>View your order</Link></div> : order?.paymentState === "authorized" ? <div className="checkout-terminal"><p>Your payment is authorized. We’re waiting for Razorpay to confirm capture. Please do not pay again.</p><Link className="button full" href={`/account/orders/${order.id}`}>Check payment status</Link></div> : order && !order.providerOrderId ? <div className="checkout-terminal checkout-setup-pending"><p>Payment setup is not confirmed yet. This checkout is saved. Check its status before starting another.</p><button type="button" className="button full" disabled={!hydrated || busy || checkingStatus} onClick={() => void checkStatus()}>{checkingStatus ? "Checking status..." : "Check checkout status"}</button><Link className="text-link" href={`/account/orders/${order.id}`}>View saved checkout</Link><Link className="text-link" href="/contact">Contact F2 Labs</Link></div> : <button type="button" className="button full" disabled={!hydrated || !ready || busy || changed} onClick={() => void pay()}>{busy ? "Please wait…" : order && !order.providerOrderId ? "Confirming checkout…" : `Pay ${formatInr(quote.totalPaise)}${paymentMode === "test" ? " in Test Mode" : ""}`}<Icon name="lock" size={17}/></button>}
      <p className="concept-note">Payment details are entered in Razorpay’s secure window. An order is paid only after server verification.</p>
    </> : ready ? <><div className="checkout-item-list" aria-label="Selected items">{lines.map(line => <article key={line.key}><Image src={line.product.variants.find(v => v.id === line.variantId)?.image ?? line.product.images[0]} alt={line.product.name} width={64} height={74}/><div><strong>{line.product.name}</strong><small>{line.variantName}{line.text ? ` · “${line.text}”` : ""}</small><small>{line.quantity} × {formatInr(line.price)}</small></div><span>{formatInr(line.total)}</span></article>)}</div><dl className="checkout-totals"><div><dt>Item subtotal</dt><dd>{formatInr(subtotal)}</dd></div>{shippingPolicy && <div><dt>Shipping estimate</dt><dd>{shippingForSubtotal(subtotal, shippingPolicy) === 0 ? "Free" : formatInr(shippingForSubtotal(subtotal, shippingPolicy))}</dd></div>}</dl><p className="muted" role={busy ? "status" : undefined}>{busy ? "Checking current prices, stock and delivery…" : "Review your address to confirm the final total."}</p><ShippingNote policy={shippingPolicy}/></> : <p className="muted" role="status">Loading your selection...</p>}</aside></div>
  </main>;
}
