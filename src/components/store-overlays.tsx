"use client";
import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { navigation } from "@/lib/config";
import { browseProducts, isSoldOut, minimumPrice, type Product } from "@/lib/catalog";
import { formatInr } from "@/lib/money";
import { Modal } from "./modal";
import { useCart, useStore } from "./store-provider";
import { CartLines, CartSummary } from "./cart-content";
import { Icon } from "./icon";
function SearchPanel({ active }: { active: boolean }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const { catalog } = useStore(); const [query, setQuery] = useState(""); const [results, setResults] = useState<Product[]>(browseProducts(undefined, "newest", "", catalog).slice(0, 4)); const [pending, setPending] = useState(false); const [error, setError] = useState(""); const [retry, setRetry] = useState(0); const router = useRouter(); const { close } = useStore();
  useEffect(() => { if (!active) return; const controller = new AbortController(); const timer = setTimeout(() => { setPending(true); setError(""); fetch(`/api/search?q=${encodeURIComponent(query)}`, { signal: controller.signal }).then(r => { if (!r.ok) throw new Error("Search is temporarily unavailable. Please retry."); return r.json(); }).then(data => { setResults(data.products); setPending(false); }).catch(e => { if (e.name !== "AbortError") { setError(e.message); setPending(false); } }); }, 200); return () => { clearTimeout(timer); controller.abort(); }; }, [query, active, retry]);
  function submit(event: React.SubmitEvent<HTMLFormElement>) { event.preventDefault(); if (!query.trim()) return; close(); router.push(`/search?q=${encodeURIComponent(query.trim())}`); }
  function changeQuery(value: string) {
    setQuery(value); setError("");
    setResults(value.trim() ? [] : browseProducts(undefined, "newest", "", catalog).slice(0, 4));
    setPending(Boolean(value.trim()));
  }
  return <>
    <form className="search-form" onSubmit={submit} role="search">
      <div className="search-input-row"><Icon name="search" size={18}/>
        <input ref={inputRef} aria-label="Search products" placeholder="Search products" inputMode="search" enterKeyHint="search" autoComplete="off" spellCheck={false} maxLength={200} value={query} onChange={event => changeQuery(event.target.value)}/>
        {query.length > 0 && <button type="button" className="search-clear" aria-label="Clear search" onClick={() => { changeQuery(""); inputRef.current?.focus({ preventScroll: true }); }}><Icon name="close" size={16}/></button>}
      </div>
    </form>
    <p className="search-results-heading">{query.trim() ? "Search results" : "Explore products"}</p>
    <div aria-live="polite" aria-busy={pending}>
      {pending && query.trim() && <p className="muted">Searching…</p>}
      {error ? <p role="alert">{error} <button className="text-link" onClick={() => setRetry(n => n + 1)}>Retry search</button></p> : <div className="search-suggestions">{results.map(p => <Link className="search-item" href={`/products/${p.slug}`} key={p.id} onClick={close}><Image src={p.images[0]} alt="" width={64} height={72}/><div><p>{p.name}</p><small>{Number.isFinite(minimumPrice(p)) ? formatInr(minimumPrice(p)) : "Request a price"}{isSoldOut(p) ? " · Sold out" : ""}</small></div></Link>)}{!pending && !results.length && <p className="muted">No products found. Try “stand”, “hanger”, or explore the collections.</p>}</div>}
    </div>
    {query.trim() && <Link className="button full search-all-results" href={`/search?q=${encodeURIComponent(query.trim())}`} onClick={close}>View all results <Icon name="arrow"/></Link>}
  </>;
}
export function StoreOverlays() {
  const { overlay, close } = useStore(); const { count } = useCart(); const path = usePathname();
  return <><Modal open={overlay === "menu"} close={close} title="Explore F2 Labs" variant="menu-modal"><nav className="mobile-nav" aria-label="Mobile navigation">{navigation.map(n => <Link href={n.href} key={n.href} onClick={close} aria-current={path.startsWith(n.href) ? "page" : undefined}>{n.label}</Link>)}<Link href="/account" onClick={close}>Account</Link><Link href="/cart" onClick={close}>Shopping cart</Link></nav></Modal><Modal open={overlay === "search"} close={close} title="Search" variant="search-modal"><SearchPanel active={overlay === "search"}/></Modal><Modal open={overlay === "cart"} close={close} title={`Your cart (${count})`} variant="drawer"><CartLines/><CartSummary drawer/></Modal></>;
}
