"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { navigation } from "@/lib/config";
import { Brand } from "./brand";
import { Icon } from "./icon";
import { useCart, useStore } from "./store-provider";
export function SiteHeader() {
  const path = usePathname(); const { open } = useStore(); const { count } = useCart();
  return <header className="site-header"><div className="wrap header-inner">
    <button className="icon-button mobile-toggle" aria-label="Toggle navigation" onClick={() => open("menu")}><Icon name="menu"/></button>
    <Link href="/" className="header-brand" aria-label="F2 Labs home"><Brand/></Link>
    <nav className="site-nav" aria-label="Main navigation">{navigation.map(n => <Link href={n.href} key={n.href} prefetch={n.href === "/collections" ? true : undefined} aria-current={path.startsWith(n.href) ? "page" : undefined}>{n.label}</Link>)}</nav>
    <div className="utilities"><button className="icon-button" aria-label="Search" onClick={() => open("search")}><Icon name="search"/></button><Link href="/account" className="icon-button account-utility" aria-label="Account"><Icon name="user"/></Link><button className="icon-button bag-control" aria-label={`Cart, ${count} items`} onClick={() => open("cart")}><Icon name="bag"/><span className="cart-count">{count}</span></button></div>
  </div></header>;
}
