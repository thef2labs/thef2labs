"use client";
import { useId, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { browseProducts, configuration, productGallery, selectProductVariant, type Product } from "@/lib/catalog";
import { formatInr } from "@/lib/money";
import { useStore } from "./store-provider";
import { Quantity } from "./quantity";
import { ProductCard } from "./product-card";
import { Icon } from "./icon";
import "./product-shopping.css";
import { ModelDetail } from "./model-detail";
import { ShippingNote } from "./shipping-note";
export function ProductDetail({ product: p, initialVariant }: { product: Product; initialVariant?: string }) {
  return p.inquiryOnly ? <ModelDetail product={p} initialVariant={initialVariant}/> : <PurchasableProductDetail product={p} initialVariant={initialVariant}/>;
}
function PurchasableProductDetail({ product: p, initialVariant }: { product: Product; initialVariant?: string }) {
  const personalizationHelpId = useId();
  const relatedHeadingId = useId();
  const images = productGallery(p);
  const [variantId, setVariantId] = useState(() => selectProductVariant(p, initialVariant).id);
  const variant = selectProductVariant(p, variantId);
  const [image, setImage] = useState(() => Math.max(0, images.indexOf(selectProductVariant(p, initialVariant).image ?? p.images[0])));
  const [quantity, setQuantity] = useState(1);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const { add, mode, catalog, shippingPolicy } = useStore();
  const categoryName = p.category[0].toUpperCase() + p.category.slice(1);
  const specifications = [["Material", p.material], ["Dimensions", p.dimensions], ["In the box", p.contents], ...(p.compatibility ? [["Compatibility", p.compatibility]] : []), ...(p.care ? [["Care", p.care]] : []), ...(mode === "fixture" ? [["Care", "Sample care guidance: wipe gently with a damp cloth. Keep away from high heat and direct sunlight."]] : [])].filter(([, value]) => Boolean(value?.trim()));
  const related = browseProducts(undefined, "newest", "", catalog).filter(item => item.id !== p.id).sort((a, b) => Number(b.category === p.category) - Number(a.category === p.category)).slice(0, 3);
  const tooLong = !!p.personalization && Array.from(text.trim()).length > p.personalization.limit;
  const unit = p.price + variant.adjustment + (text.trim() ? p.personalization?.surcharge ?? 0 : 0);
  return <main className="wrap product-page">
    <nav className="product-breadcrumbs" aria-label="Breadcrumb"><Link href="/">Home</Link><span aria-hidden="true">/</span><Link href="/collections">Collections</Link><span aria-hidden="true">/</span><Link href={`/collections/${p.category}`}>{categoryName}</Link></nav>
    <div className="product-detail">
      <div className="product-gallery-panel"><div className="product-main-image"><Image src={images[image] ?? images[0]} alt={image ? `${p.name} alternate view` : p.name} fill sizes="(max-width:767px) 92vw,46vw" preload/></div>
        <div className="product-gallery-footer"><div className="thumbnails" role="group" aria-label="Product gallery">{images.map((src, i) => <button className="thumbnail" key={src} aria-label={i === 0 ? "View product image" : src === "/images/studio.webp" ? "View studio setting" : `View alternate image ${i + 1}`} aria-pressed={image === i} onClick={() => setImage(i)}><Image src={src} alt="" width={80} height={80}/></button>)}</div><span className="product-photo-count" aria-live="polite">{image + 1} / {images.length}</span></div>
      </div>
      <div className="product-information"><header className="product-intro"><p className="product-vendor">F2 Labs / {categoryName}</p><h1>{p.name}</h1>
        <div className="product-price-row"><div className="detail-price">{formatInr(unit)}{p.compareAt && !text.trim() && <span className="compare">{formatInr(p.compareAt + variant.adjustment)}</span>}</div><p className={`product-availability ${variant.stock ? "" : "is-sold-out"}`} role="status"><span/>{variant.stock ? "Available" : "Sold out"}</p></div><p className="lede">{p.summary}</p>
        </header><div className="product-purchase"><div className="product-options"><div><span className="field">{p.slug === "helmet-holder" ? "Pack" : "Color"}: {variant.name}</span><div className="option-buttons" role="group" aria-label={p.slug === "helmet-holder" ? "Product pack" : "Product color"}>{p.variants.map(v => <button type="button" className="option-button product-color-option" key={v.id} aria-pressed={variant.id === v.id} onClick={() => { setVariantId(v.id); setQuantity(1); setError(""); window.history.replaceState(null, "", `?variant=${v.id}`); setImage(Math.max(0, images.indexOf(v.image ?? p.images[0]))); }}><span className="product-color-dot" style={{ background: v.color }}/>{v.name}{!v.stock ? " · Sold out" : ""}</button>)}</div>{mode === "fixture" && <p className="product-color-note">Concept images show the featured finish; alternate colors are samples.</p>}{mode === "connected" && !variant.image && <p className="product-color-note">Main product image shown. A separate {variant.name.toLowerCase()} photo isn’t available.</p>}</div>
          {p.personalization && <label className="field">Personalization <small>Optional · max {p.personalization.limit} characters · adds {formatInr(p.personalization.surcharge)} per item</small><input aria-label="Personalization" value={text} placeholder="A name, a word, a little more you" aria-invalid={tooLong} aria-describedby={personalizationHelpId} onChange={e => setText(e.target.value)}/><small id={personalizationHelpId} className={tooLong ? "field-error" : ""}>{tooLong ? `Use ${p.personalization.limit} characters or fewer.` : `${Array.from(text.trim()).length} / ${p.personalization.limit} characters`}</small></label>}
          <div className="product-selection-total" aria-live="polite"><div><span>Item total</span><small>{quantity} × {formatInr(unit)}{text.trim() ? " · includes personalization" : ""}</small></div><strong>{formatInr(unit * quantity)}</strong></div>
          <div className="purchase-row"><Quantity value={quantity} change={setQuantity} max={Math.min(99, variant.stock)}/><button type="button" className="button" disabled={!variant.stock || tooLong} onClick={() => { try { configuration(p, variant.id, text, quantity); add({ slug: p.slug, variantId: variant.id, text, quantity }); setError(""); } catch(e) { setError((e as Error).message); } }}><Icon name="bag" size={18}/>{variant.stock ? "Add to cart" : "Sold out"}</button></div>
          <p className="product-cart-hint"><Icon name="box" size={16}/>Adding to your cart doesn’t reserve stock.</p>
          {mode === "connected" && <ShippingNote policy={shippingPolicy}/>}
          {error && <p className="error" role="alert">{error}</p>}
        </div>
        <div className="product-details"><details className="product-disclosure"><summary>About this piece <Icon name="plus" size={16}/></summary><div><p className="product-summary">{p.summary}</p><p className="product-description">{p.description}</p></div></details><details className="product-disclosure"><summary>Details &amp; care <Icon name="plus" size={16}/></summary><dl className="product-specs">{specifications.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>{!specifications.length && <p className="product-color-note">Contact us for dimensions, materials and included components before ordering.</p>}</details></div>
        <Link className="product-question" href="/contact"><Icon name="support" size={19}/><span>Not sure if it’s the right fit?<strong>Ask us about this piece <span aria-hidden="true">↗</span></strong></span></Link></div>
      </div>
    </div>
    {related.length > 0 && <section className="product-related" aria-labelledby={relatedHeadingId}><div className="section-top"><div><p className="kicker">Keep exploring</p><h2 id={relatedHeadingId}>More for your space.</h2></div><Link className="text-link" href={`/collections/${p.category}`}>Explore {categoryName.toLowerCase()} <Icon name="arrow" size={17}/></Link></div><div className="product-grid">{related.map(item => <ProductCard key={item.id} product={item}/>)}</div></section>}
  </main>;
}
