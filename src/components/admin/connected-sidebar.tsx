"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Brand } from "@/components/brand";
import { AdminGlyph } from "./operations-ui";
import { AdminAccount } from "./admin-account";

export function ConnectedSidebar({ sections, current, account, paymentMode = "test" }: { paymentMode?: string; sections: string[]; current: string; account: { email: string; role: string } }) {
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const media = window.matchMedia("(max-width:850px)");
    const resized = () => { if (!media.matches) setOpen(false); };
    media.addEventListener("change", resized);
    return () => { document.body.style.overflow = previous; media.removeEventListener("change", resized); };
  }, [open]);
  function close() { setOpen(false); menu.current?.focus(); }
  return <aside className={`admin-sidebar ${open ? "is-open" : ""}`} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }} onClick={event => { if (event.target instanceof Element && event.target.closest("a[href]")) setOpen(false); }} onKeyDown={event => { if (event.key === "Escape" && open) { event.preventDefault(); close(); } }}>
    <Link href="/admin" className="admin-brand" aria-label="F2 Labs operations"><Brand/><small>OPERATIONS</small><span className="admin-mobile-mode">{paymentMode === "live" ? "Live" : paymentMode === "test" ? "Test" : "Off"}</span></Link>
    <button ref={menu} id="connected-admin-menu" className="admin-menu-button" aria-label="Workspace menu" aria-expanded={open} aria-controls="connected-admin-nav" onClick={() => setOpen(!open)}><svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true"><path d={open ? "m6 6 12 12M6 18 18 6" : "M4 6h16M4 12h16M4 18h16"}/></svg></button>
    <div className="admin-mobile-account"><AdminAccount {...account}/></div>
    {open && <button type="button" tabIndex={-1} className="admin-menu-backdrop" aria-label="Close navigation" onClick={close}/>}
    <nav id="connected-admin-nav" aria-label="Admin navigation" onKeyDown={event => {
      if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); close(); }
    }}>{sections.map(section => <Link key={section} href={section === "overview" ? "/admin" : `/admin/${section}`} aria-current={current === section ? "page" : undefined} onClick={() => setOpen(false)}><AdminGlyph name={section}/><span>{section === "announcements" ? "Offers & announcements" : section === "audit" ? "Activity log" : section === "staff" ? "Staff & access" : section[0].toUpperCase() + section.slice(1)}</span>{current === section && <span className="op-nav-indicator"/>}</Link>)}</nav>
    <div className="admin-sidebar-footer"><Link href="/">View storefront ↗</Link></div>
  </aside>;
}
