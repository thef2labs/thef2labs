"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Icon } from "./icon";

const links = [
  { href: "/account", label: "Overview", icon: "user" },
  { href: "/account/addresses", label: "Saved addresses", icon: "pin" },
  { href: "/account/orders", label: "Order history", icon: "box" },
  { href: "/account/security", label: "Password & security", icon: "lock" },
];

export function ConnectedAccountNavigation() {
  const navigation = useRef<HTMLElement>(null);
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const pathname = usePathname();
  useEffect(() => {
    const nav = navigation.current, active = nav?.querySelector('[aria-current="page"]');
    if (!nav || !active || nav.scrollWidth <= nav.clientWidth) return;
    const navBox = nav.getBoundingClientRect(), activeBox = active.getBoundingClientRect();
    if (activeBox.left < navBox.left) nav.scrollLeft -= navBox.left - activeBox.left;
    else if (activeBox.right > navBox.right) nav.scrollLeft += activeBox.right - navBox.right;
  }, [pathname]);
  return <nav ref={navigation} className="account-nav" aria-label="Account navigation">{links.map(({ href, label, icon }) => <Link key={href} href={href} prefetch={true} scroll={false} aria-current={pathname === href || href === "/account/orders" && pathname.startsWith(href + "/") ? "page" : undefined}><Icon name={icon} size={18}/>{label}</Link>)}<button disabled={pending} onClick={async () => {
    if (pending) return;
    setPending(true);
    setMessage("Signing out…");
    try {
      const response = await fetch("/api/auth/signout", { method: "POST" });
      if (!response.ok) throw new Error();
      try { sessionStorage.removeItem("f2labs.demo-order"); } catch { /* Storage is optional; successful sign-out must still leave the private page. */ }
      window.location.assign(new URL("/account/login", window.location.origin).href);
    } catch { setMessage("Sign-out failed. Please retry."); setPending(false); }
  }}><Icon name="logout" size={18}/>Sign out</button><span role="status">{message}</span></nav>;
}
