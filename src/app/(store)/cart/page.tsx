import { CartLines, CartSummary } from "@/components/cart-content";
export const metadata = { title: "Your cart" };
export default function Page() { return <main className="wrap editorial cart-page"><div className="page-heading"><p className="kicker">Good things, gathered</p><h1>Your cart.</h1></div><div className="cart-page-grid"><CartLines/><CartSummary/></div></main>; }
