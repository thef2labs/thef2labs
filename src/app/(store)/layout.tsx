import { Suspense } from "react";
import Link from "next/link";
import { Brand } from "@/components/brand";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { StoreProvider } from "@/components/store-provider";
import { StoreOverlays } from "@/components/store-overlays";
import { loadCatalog } from "@/lib/catalog-server";
import { readEnvironment } from "@/lib/environment";
import { products, type Product } from "@/lib/catalog";
import type { Environment } from "@/lib/environment";
import { checkoutAvailable, publicShippingPolicy } from "@/lib/checkout-rules";
import { shippingMoney, shippingPolicyText } from "@/lib/shipping";

async function StoreContent({ children }: { children: React.ReactNode }) {
  const environment = readEnvironment();
  const catalog = await loadCatalog();
  return <StoreShell catalog={catalog} environment={environment}>{children}</StoreShell>;
}
function StoreShell({ children, catalog, environment }: { children: React.ReactNode; catalog: Product[]; environment: Environment }) {
  const shipping = environment.mode === "connected" ? publicShippingPolicy() : null;
  return <StoreProvider catalog={catalog} mode={environment.mode} paymentMode={environment.payment} shippingPolicy={shipping} canCheckout={environment.mode === "fixture" || checkoutAvailable(environment)}>
    <a className="skip-link" href="#main-content">Skip to content</a>
    {shipping && <div className="shipping-announcement"><Link href="/policies/shipping">{shipping.shippingPaise && shipping.freeShippingThresholdPaise != null ? <>{shippingMoney(shipping.shippingPaise)} shipping below {shippingMoney(shipping.freeShippingThresholdPaise)} <span aria-hidden="true">·</span> Free shipping {shippingMoney(shipping.freeShippingThresholdPaise)}+</> : shippingPolicyText(shipping)}</Link></div>}
    {environment.mode === "fixture" ? <div className="demo-note">F2 Labs concept storefront · Sample products &amp; demonstration checkout</div> : environment.application !== "production" && <div className="demo-note">F2 Labs development store · {checkoutAvailable(environment) ? "Test checkout only · No real charges" : "Connected data · Purchases unavailable"}</div>}
    <noscript><p className="demo-panel">Enable JavaScript to use the interactive preview forms and shopping controls.</p></noscript>
    <Suspense fallback={<header className="site-header"><div className="wrap header-inner"><Link href="/" aria-label="F2 Labs home"><Brand/></Link><Link href="/collections" className="text-link">Collections</Link></div></header>}><SiteHeader /></Suspense>
    <div className="page-content" id="main-content" tabIndex={-1}>{children}</div>
    <SiteFooter />
    <Suspense fallback={null}><StoreOverlays /></Suspense>
  </StoreProvider>;
}

export default function StoreLayout({ children }: { children: React.ReactNode }) { const environment = readEnvironment(); if (environment.mode === "fixture") return <StoreShell catalog={products} environment={environment}>{children}</StoreShell>; return <Suspense fallback={<main className="wrap section" aria-busy="true">Opening F2 Labs...</main>}><StoreContent>{children}</StoreContent></Suspense>; }
