import Link from "next/link";
import { shippingPolicyText, shippingProgress, type ShippingPolicy } from "@/lib/shipping";

export function ShippingNote({ policy, subtotal, onNavigate }: { policy?: ShippingPolicy | null; subtotal?: number; onNavigate?: () => void }) {
  if (!policy) return null;
  return <p className="shipping-note" aria-live={subtotal === undefined ? undefined : "polite"}>{subtotal === undefined ? shippingPolicyText(policy) : shippingProgress(subtotal, policy)} <Link href="/policies/shipping" onClick={onNavigate}>Shipping details</Link></p>;
}
