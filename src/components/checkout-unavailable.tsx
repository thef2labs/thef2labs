import Link from "next/link";
import { requireAccount } from "@/lib/supabase/session";

export async function CheckoutUnavailable() {
  await requireAccount("/checkout");
  return <main className="wrap editorial section"><p className="kicker">F2 Labs / Checkout</p><h1>We’re getting ready for your first order.</h1><p>Online checkout isn’t available yet. Your selected items remain in your cart. You can keep exploring or ask us about a piece you have in mind.</p><div className="actions"><Link href="/cart" className="button">Return to your cart</Link><Link href="/contact" className="text-link">Ask a product question</Link></div></main>;
}
