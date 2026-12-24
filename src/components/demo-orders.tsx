"use client";
import { useMemo, useSyncExternalStore } from "react";
import Image from "next/image";
import Link from "next/link";
import { demoOrderEvent, demoOrderKey, type DemoOrder } from "@/lib/demo-order";
import { formatInr } from "@/lib/money";
import { Icon } from "./icon";
function subscribe(listener: () => void) {
  window.addEventListener(demoOrderEvent, listener);
  window.addEventListener("storage", listener);
  window.addEventListener("pageshow", listener);
  return () => {
    window.removeEventListener(demoOrderEvent, listener);
    window.removeEventListener("storage", listener);
    window.removeEventListener("pageshow", listener);
  };
}
function snapshot() { try { return sessionStorage.getItem(demoOrderKey); } catch { return null; } }
function useDemoOrder() {
  const raw = useSyncExternalStore<string | null | undefined>(subscribe, snapshot, () => undefined);
  const order = useMemo(() => {
    try {
      const value = JSON.parse(raw ?? "null");
      if (value && typeof value.id === "string" && value.id.startsWith("DEMO-") && Array.isArray(value.items)) return value as DemoOrder;
    } catch { /* A damaged demonstration is treated as absent. */ }
    return null;
  }, [raw]);
  return { order, ready: raw !== undefined };
}
export function DemoOrders({ id, confirmation = false }: { id?: string; confirmation?: boolean }) {
  const { order, ready } = useDemoOrder();
  if (!ready) return <p aria-busy="true">Restoring sample order…</p>;
  if (!order || (id && order.id !== id)) return <div className="empty-state"><h2>{confirmation ? "No sample confirmation yet." : "Your next story starts here."}</h2><p>No demonstration order is available in this browser session.</p><Link className="button" href="/collections">Explore the collection →</Link></div>;
  if (!id && !confirmation) return <Link className="order-card" href={`/account/orders/${order.id}`}><p className="kicker">Demonstration · Not a real order</p><h2>{order.id}</h2><p>{order.items.reduce((sum, i) => sum + i.quantity, 0)} items · {formatInr(order.total)}</p><span className="text-link">View sample order →</span></Link>;
  return <div>{confirmation && <div className="status-panel"><span className="service-icon"><Icon name="check" size={32}/></span><p className="kicker">Demonstration complete</p><h1>A preview, beautifully finished.</h1><p>No real order was submitted and no payment was taken.</p></div>}<div className="demo-panel"><strong>{order.id}</strong> · Sample order snapshot, saved only in this browser session. No fulfillment is scheduled.</div>{order.items.map((item, i) => <article className="cart-line" key={i}><Image src={item.image} alt={item.name} width={90} height={100}/><div><h3>{item.name}</h3><p>{item.variant}{item.text ? ` · “${item.text}”` : ""}</p><p>{item.quantity} × {formatInr(item.unit)}</p><strong>{formatInr(item.total)}</strong></div></article>)}<div className="cart-summary"><div className="subtotal"><span>Sample total</span><span>{formatInr(order.total)}</span></div></div><div className="actions" style={{ paddingBlock: 32 }}><Link className="button" href="/collections">Continue exploring →</Link><Link className="text-link" href="/account/orders">Sample order history</Link></div></div>;
}
