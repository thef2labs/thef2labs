"use client";
import { useRef, useState } from "react";
import Image from "next/image";
import { browseProducts, categories } from "@/lib/catalog";
import { ProductCard } from "./product-card";
import { useStore } from "./store-provider";
export function FeaturedProducts() {
  const { catalog, mode } = useStore(); const options = mode === "fixture" ? categories : [{ slug: "", name: "All models" }, ...categories]; const [category, setCategory] = useState(mode === "fixture" ? "gaming" : "");
  return <><div className="tabs" role="tablist" aria-label="Featured collections">{options.map(c => <button role="tab" id={`tab-${c.slug}`} aria-controls="featured-products" key={c.slug} aria-selected={category === c.slug} onClick={() => setCategory(c.slug)} onKeyDown={e => { const direction = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (!direction) return; e.preventDefault(); const index = (options.findIndex(item => item.slug === c.slug) + direction + options.length) % options.length; setCategory(options[index].slug); document.getElementById(`tab-${options[index].slug}`)?.focus(); }} tabIndex={category === c.slug ? 0 : -1}>{c.name}</button>)}</div><div id="featured-products" role="tabpanel" aria-labelledby={`tab-${category}`} className="product-grid">{browseProducts(category, "newest", "", catalog).slice(0, 3).map(p => <ProductCard product={p} key={p.id}/>)}</div></>;
}
export function SocialGallery() {
  const { catalog: products } = useStore(); const ref = useRef<HTMLDivElement>(null);
  return <><div className="gallery-actions"><button className="icon-button" aria-label="Previous gallery images" onClick={() => ref.current?.scrollBy({ left: -350, behavior: "smooth" })}>←</button><button className="icon-button" aria-label="Next gallery images" onClick={() => ref.current?.scrollBy({ left: 350, behavior: "smooth" })}>→</button></div><div className="social-gallery" ref={ref}>{products.map(p => <div className="social-tile" key={p.id}><Image src={p.images[0]} alt={p.name} fill sizes="(max-width:479px) 66vw,25vw"/></div>)}</div></>;
}
