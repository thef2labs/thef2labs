import Link from "next/link";
import { publicShippingPolicy } from "@/lib/checkout-rules";
import { shippingPolicyText } from "@/lib/shipping";

export function ShippingInformation() {
  const policy = publicShippingPolicy();
  return <main className="wrap policy-page section"><p className="kicker">F2 Labs / Shipping</p><h1>Shipping information</h1><p className="lede">Delivery charges, clearly explained.</p>
    <section><h2>Shipping fees</h2><p>{policy ? shippingPolicyText(policy) : "Shipping fees are confirmed in your checkout total before payment."}</p><p className="muted">Free-shipping eligibility uses the item subtotal before shipping and any separately added tax. Your cart shows how much more you need to qualify. The final shipping charge is shown before payment.</p></section>
    <section><h2>Delivery details</h2><p className="muted">Available delivery locations are checked using your Indian PIN code at checkout. Contact us to confirm dispatch timing or any specific delivery requirements before ordering.</p></section>
    <section><h2>Custom and bulk orders</h2><p className="muted">Custom-print and bulk-order estimates include their own production and delivery arrangements. Please confirm these with us when accepting your estimate.</p></section>
    <Link href="/contact" className="text-link">Ask about delivery</Link>
  </main>;
}
