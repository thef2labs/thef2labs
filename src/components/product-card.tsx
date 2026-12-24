"use client";
import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { type Product, isSoldOut, minimumPrice, productGallery, selectProductVariant } from "@/lib/catalog";
import { formatInr } from "@/lib/money";
export function ProductCard({ product: p, eager = false }: { product: Product; eager?: boolean }) {
  const images = productGallery(p);
  const [index, setIndex] = useState(() => Math.max(0, images.indexOf(selectProductVariant(p)?.image ?? p.images[0])));
  const [variantId, setVariantId] = useState(() => selectProductVariant(p)?.id ?? "");
  const variant = selectProductVariant(p, variantId);
  const href = `/products/${p.slug}${variant ? `?variant=${variant.id}` : ""}`;
  return <article className={`product-card${p.inquiryOnly ? " real-model-card" : ""}`}>
    <div className="card-media">
      <Link className="card-main-link" href={href} aria-label={`View ${p.name}`}><Image className="card-image" src={images[index] ?? images[0]} alt={index ? `${p.name} alternate view` : p.name} fill sizes="(max-width:850px) 44vw,30vw" loading={eager ? "eager" : "lazy"}/></Link>
      {p.inquiryOnly ? null : isSoldOut(p) ? <span className="badge sold">Sold out</span> : !variant?.stock ? <span className="badge sold">Color sold out</span> : p.compareAt ? <span className="badge">Sale</span> : null}
      {images.length > 1 && <div className="card-controls"><button className="icon-button" aria-label={`Previous image of ${p.name}`} onClick={() => setIndex((index + images.length - 1) % images.length)}>←</button><span className="gallery-position" aria-live="polite">{Math.min(index + 1, images.length)} / {images.length}</span><button className="icon-button" aria-label={`Next image of ${p.name}`} onClick={() => setIndex((index + 1) % images.length)}><span className="mobile-gallery-position" aria-hidden="true">{Math.min(index + 1, images.length)} / {images.length}</span>→</button></div>}
    </div>
    <div className="card-details"><div><h3><Link href={href}>{p.name}</Link></h3><span className="card-category">{p.category}</span>{variant && <span className="card-selection">{variant.name}{!p.inquiryOnly && !variant.stock ? " · Sold out" : ""}<span className="card-personalization">{p.personalization ? " · Personalize it" : ""}</span></span>}</div>{!Number.isFinite(minimumPrice(p)) ? <Link className="model-price-link" href={`/contact?model=${encodeURIComponent(p.slug)}`}>Request a price ↗</Link> : <div className="price">{formatInr(p.price + (variant?.adjustment ?? 0))}{p.compareAt && <span className="compare">{formatInr(p.compareAt + (variant?.adjustment ?? 0))}</span>}</div>}</div>
    {!!p.variants.length && <div className="swatches card-swatches" role="group" aria-label={`${p.name} ${p.slug === "helmet-holder" ? "options" : "colors"}`}>{p.variants.map(v => <button className="swatch" key={v.id} title={`${v.name}${v.stock || p.inquiryOnly ? "" : " · Sold out"}`} aria-label={`${p.name}: ${v.name}`} aria-pressed={v.id === variant.id} onClick={() => { setVariantId(v.id); setIndex(Math.max(0, images.indexOf(v.image ?? p.images[0]))); }}><span style={{ background: v.color }}/></button>)}</div>}
  </article>;
}
