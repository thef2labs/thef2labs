"use client";
import Image from "next/image";
import Link from "next/link";
import { formatInr } from "@/lib/money";
import { useCart, useStore } from "./store-provider";
import { Quantity } from "./quantity";
import { useState } from "react";
import { Icon } from "./icon";
import { shippingForSubtotal } from "@/lib/shipping";
import { ShippingNote } from "./shipping-note";
export function CartLines() {
  const { lines, update, remove, notice } = useCart(); const { close } = useStore(); const [error, setError] = useState("");
  return <div className={`cart-lines${!lines.length ? " cart-lines-empty" : ""}`}>{notice && <p role="status" className="demo-panel">{notice}</p>}{error && <p role="alert" className="error">{error}</p>}{!lines.length ? <div className="empty-state cart-empty-state"><span className="cart-empty-icon" aria-hidden="true"><Icon name="bag" size={28}/></span><h2>Your cart is empty.</h2><p>Find a piece for your space.</p><Link href="/collections" className="button" onClick={close}>Continue shopping</Link></div> : lines.map(line => <article className="cart-line" key={line.key}><Image src={line.product.variants.find(v => v.id === line.variantId)?.image ?? line.product.images[0]} alt={`${line.product.name} · ${line.variantName}`} width={90} height={100}/><div><h3><Link href={`/products/${line.slug}?variant=${line.variantId}`} onClick={close}>{line.product.name}</Link></h3><p>{line.variantName}{line.text ? ` · “${line.text}”` : ""}</p><p>{formatInr(line.price)} each</p><div className="cart-line-bottom"><Quantity value={line.quantity} max={line.product.variants.find(v => v.id === line.variantId)!.stock} change={n => { try { update(line.key, n); setError(""); } catch (e) { setError((e as Error).message); } }}/><strong className="price">{formatInr(line.total)}</strong><button className="remove-button" aria-label={`Remove ${line.product.name}`} onClick={() => remove(line.key)}>Remove</button></div></div></article>)}</div>;
}
export function CartSummary({ drawer = false }: { drawer?: boolean }) {
  const { subtotal, count } = useCart(); const { close, mode, canCheckout, paymentMode, shippingPolicy } = useStore();
  if (!count) return null;
  return <aside className="cart-summary">
    <p className="cart-summary-label">{count} {count === 1 ? "item" : "items"}, chosen by you</p>
    <div className="subtotal"><span>{mode === "fixture" ? "Subtotal" : "Item subtotal"}</span><span>{formatInr(subtotal)}</span></div>
    {mode === "connected" && shippingPolicy && <><div className="cart-shipping-row"><span>Shipping</span><strong>{shippingForSubtotal(subtotal, shippingPolicy) === 0 ? "Free" : formatInr(shippingForSubtotal(subtotal, shippingPolicy))}</strong></div><ShippingNote policy={shippingPolicy} subtotal={subtotal} onNavigate={close}/></>}
    {mode === "fixture" ? <>
      <p>Delivery and any applicable taxes are shown before payment.</p>
      <Link href="/checkout" className="button full" onClick={close}>Continue to checkout</Link>
      <p>Demo storefront · No real orders or charges.</p>
    </> : canCheckout ? <>
      <p>Review your address and final total before payment.</p>
      <Link href="/checkout" className="button full" onClick={close}>{paymentMode === "test" ? "Continue to test checkout" : "Continue to checkout"}</Link>
      {paymentMode === "test" && <p>Razorpay Test Mode · No real money is charged.</p>}
    </> : <>
      <div className="cart-availability"><Icon name="clock" size={19}/><div><strong>Online checkout is not open yet.</strong><p>Your selections stay in this cart. Address eligibility and final totals are confirmed at checkout.</p></div></div>
      <button type="button" className="button full" disabled>Checkout unavailable</button>
      <Link className="cart-question-link" href="/contact" onClick={close}>Ask a product question <Icon name="arrow" size={17}/></Link>
    </>}
    {drawer && <Link href="/cart" className="text-link" onClick={close}>View your cart</Link>}
  </aside>;
}
