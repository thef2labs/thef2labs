"use client";
import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { minimumPrice, productGallery, selectProductVariant, type Product } from "@/lib/catalog";
import { formatInr } from "@/lib/money";
import { useStore } from "./store-provider";
import { ProductCard } from "./product-card";
import { Icon } from "./icon";

export function ModelDetail({ product: p, initialVariant }: { product: Product; initialVariant?: string }) {
  const [variantId, setVariantId] = useState(selectProductVariant(p, initialVariant)?.id ?? "");
  const variant = selectProductVariant(p, variantId);
  const [image, setImage] = useState(Math.max(0, productGallery(p).indexOf(variant?.image ?? p.images[0])));
  const images = productGallery(p);
  const { catalog } = useStore();
  const related = catalog.filter(item => item.active && item.id !== p.id).slice(0, 3);
  return <main className="wrap product-page real-model-page">
    <nav className="product-breadcrumbs" aria-label="Breadcrumb"><Link href="/">Home</Link><span aria-hidden="true">/</span><Link href="/collections">Collections</Link><span aria-hidden="true">/</span><Link href={`/collections/${p.category}`}>{p.category[0].toUpperCase() + p.category.slice(1)}</Link></nav>
    <div className="product-detail"><div className="product-gallery-panel">
      <div className="product-main-image"><Image src={images[image]} alt={`${p.name}${image ? ` — view ${image + 1}` : ""}`} fill sizes="(max-width:767px) 92vw,46vw" preload/></div>
      <div className="product-gallery-footer"><div className="thumbnails" role="group" aria-label="Product gallery">{images.map((src, index) => <button className="thumbnail" key={src} aria-label={`View photo ${index + 1}`} aria-pressed={index === image} onClick={() => setImage(index)}><Image src={src} alt="" width={80} height={80}/></button>)}</div><span className="product-photo-count" aria-live="polite">{image + 1} / {images.length}</span></div>
    </div><div className="product-information"><p className="product-vendor">From the F2 Labs workbench</p><h1>{p.name}</h1>{Number.isFinite(minimumPrice(p)) && <p className="detail-price">{formatInr(p.price + (variant?.adjustment ?? 0))}</p>}<p className="lede">{p.summary}</p><p className="model-description">{p.description}</p>
      {!!p.variants.length && <div className="option-buttons" role="group" aria-label="Product options">{p.variants.map(v => <button type="button" className="option-button" key={v.id} aria-pressed={v.id === variant?.id} onClick={() => { setVariantId(v.id); setImage(Math.max(0, images.indexOf(v.image ?? p.images[0]))); window.history.replaceState(null, "", `?variant=${v.id}`); }}>{v.name}</button>)}</div>}
      <div className="model-inquiry"><Link className="button orange" href={`/contact?model=${encodeURIComponent(p.slug)}${variant ? `&variant=${variant.id}` : ""}`}>{Number.isFinite(minimumPrice(p)) ? "Ask about availability" : "Request a price"} <Icon name="arrow" size={18}/></Link><p>We will confirm availability and timing with you.</p></div>
      <Link className="product-question" href="/contact?topic=custom-print"><Icon name="print" size={19}/><span>Have something else in mind?<strong>Start a custom print ↗</strong></span></Link>
    </div></div>
    {!!related.length && <section className="product-related" aria-label="More from F2 Labs"><div className="section-top"><h2>Keep exploring.</h2><Link className="text-link" href="/collections">All models <Icon name="arrow" size={17}/></Link></div><div className="product-grid">{related.map(item => <ProductCard key={item.id} product={item}/>)}</div></section>}
  </main>;
}
