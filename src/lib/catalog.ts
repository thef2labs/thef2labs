export type Category = string;
export type Variant = { id: string; name: string; color: string; stock: number; adjustment: number; image?: string };
export type Product = { id: string; slug: string; name: string; category: Category; summary: string; description: string; price: number; compareAt?: number; images: string[]; variants: Variant[]; inquiryOnly?: boolean; personalization?: { limit: number; surcharge: number }; material: string; dimensions: string; contents: string; compatibility?: string; care?: string; created: string; active: boolean };
export const categories: { slug: Category; name: string }[] = [{ slug: "gaming", name: "Gaming" }, { slug: "home", name: "Home" }, { slug: "lifestyle", name: "Lifestyle" }];
const variants = (prefix: string, stock = 12): Variant[] => [
  { id: `${prefix}-orange`, name: "Ember", color: "#c65329", stock, adjustment: 0 },
  { id: `${prefix}-stone`, name: "Stone", color: "#dcd9ce", stock, adjustment: 0 },
  { id: `${prefix}-charcoal`, name: "Charcoal", color: "#343b38", stock: stock ? 5 : 0, adjustment: 10000 },
];
const common = { active: true, material: "PLA+ · a plant-derived printing material", dimensions: "Sample dimensions — confirm the final product specification before ordering.", contents: "One F2 Labs accessory. Devices and styling props are not included." };
export const products: Product[] = [
  { ...common, id: "arc", slug: "arc-console-stand", name: "Arc Console Stand", category: "gaming", summary: "A better foundation for your next session.", description: "A sculpted pair of supports that gives your console room to breathe. Fine printed layers, considered curves, and a place for every detail. This is an original concept render; device compatibility is illustrative.", price: 99900, compareAt: 149900, images: ["/images/console.webp", "/images/studio.webp"], variants: variants("arc"), personalization: { limit: 12, surcharge: 30000 }, created: "2026-12-08" },
  { ...common, id: "column", slug: "column-controller-dock", name: "Column Controller Dock", category: "gaming", summary: "Your controller's place between worlds.", description: "Architectural fluting meets a soft, stable silhouette. A sculptural home for your controller, made to look just as good between sessions.", price: 69900, images: ["/images/controller.webp", "/images/studio.webp"], variants: variants("column").map(v => ({ ...v, name: v.name === "Ember" ? "Limestone" : v.name, color: v.name === "Ember" ? "#d6cdbc" : v.color })), created: "2026-12-07" },
  { ...common, id: "loop", slug: "loop-headphone-stand", name: "Loop Headphone Stand", category: "gaming", summary: "Less clutter. More headspace.", description: "A continuous arch and a reassuringly broad base. Keep your headphones within reach and your desk beautifully clear.", price: 89900, images: ["/images/headphone.webp", "/images/studio.webp"], variants: [{ id: "loop-charcoal", name: "Charcoal", color: "#343b38", stock: 8, adjustment: 0 }, { id: "loop-stone", name: "Stone", color: "#dcd9ce", stock: 0, adjustment: 0 }], created: "2026-12-06" },
  { ...common, id: "glow", slug: "flute-ambient-lamp", name: "Flute Ambient Lamp", category: "home", summary: "A warmer kind of downtime.", description: "A gently fluted shade softens light into an inviting amber glow. Designed as a quiet focal point for a desk, bedside, or the corner you call your own.", price: 149900, images: ["/images/lamp.webp", "/images/studio.webp"], variants: variants("glow", 0), created: "2026-12-05" },
  { ...common, id: "grid", slug: "grid-desk-organizer", name: "Grid Desk Organizer", category: "home", summary: "Small things. A little more in order.", description: "Pens, cables, and daily essentials, gathered into one thoughtful system. Modular shapes bring a calmer rhythm to your workspace.", price: 79900, images: ["/images/organizer.webp", "/images/studio.webp"], variants: [{ id: "grid-sage", name: "Sage", color: "#80998a", stock: 10, adjustment: 0 }, { id: "grid-stone", name: "Stone", color: "#dcd9ce", stock: 5, adjustment: 0 }], created: "2026-12-04" },
  { ...common, id: "tilt", slug: "tilt-phone-stand", name: "Tilt Phone Stand", category: "lifestyle", summary: "A new angle on your everyday.", description: "A compact foldable stand for the moments you need your hands back. Warm color, rounded edges, and a simple form that finds its place anywhere.", price: 34900, images: ["/images/phone.webp", "/images/studio.webp"], variants: variants("tilt"), personalization: { limit: 10, surcharge: 15000 }, created: "2026-12-03" },
];
export const sortChoices = [{ value: "newest", label: "Newest" }, { value: "price-asc", label: "Price: low to high" }, { value: "price-desc", label: "Price: high to low" }, { value: "name-asc", label: "Name: A to Z" }];
export function minimumPrice(p: Product) { return Number.isSafeInteger(p.price) && p.price > 0 ? p.price + (p.variants.length ? Math.min(...p.variants.map(v => v.adjustment)) : 0) : Infinity; }
export function isSoldOut(p: Product) { return !p.inquiryOnly && p.variants.every(v => v.stock < 1); }
export function selectProductVariant(p: Product, requestedId?: string) {
  const byPrice = (a: Variant, b: Variant) => a.adjustment - b.adjustment || Number(b.image === p.images[0]) - Number(a.image === p.images[0]);
  return p.variants.find(v => v.id === requestedId) ?? p.variants.filter(v => v.stock > 0).sort(byPrice)[0] ?? [...p.variants].sort(byPrice)[0];
}
export function productGallery(p: Product) {
  const images = [...new Set([...p.images, ...p.variants.flatMap(v => v.image ? [v.image] : [])])];
  return images.length ? images : ["/images/unavailable.svg"];
}
export function browseProducts(category?: string, sort = "newest", query = "", catalog: Product[] = products) {
  const q = query.trim().toLocaleLowerCase();
  return catalog.filter(p => p.active && (!category || p.category === category) && (!q || `${p.name} ${p.summary}`.toLocaleLowerCase().includes(q))).sort((a, b) => {
    if (sort.startsWith("price-") && Number.isFinite(minimumPrice(a)) !== Number.isFinite(minimumPrice(b))) return Number.isFinite(minimumPrice(a)) ? -1 : 1;
    const delta = sort === "price-asc" ? minimumPrice(a) - minimumPrice(b) : sort === "price-desc" ? minimumPrice(b) - minimumPrice(a) : sort === "name-asc" ? a.name.localeCompare(b.name) : b.created.localeCompare(a.created);
    return delta || a.slug.localeCompare(b.slug);
  });
}
export function getProduct(slug: string, catalog: Product[] = products) { return catalog.find(p => p.slug === slug && p.active); }
export function configuration(p: Product, variantId: string, text: string, quantity: number, allowUnavailable = false) {
  if (p.inquiryOnly) throw new Error("Request a price for this model before ordering.");
  const variant = p.variants.find(v => v.id === variantId);
  const personalization = text.trim();
  if (!variant) throw new Error("Choose an available color.");
  if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 99 || (!allowUnavailable && quantity > variant.stock)) throw new Error(variant.stock || allowUnavailable ? `Choose a quantity from 1 to ${allowUnavailable ? 99 : Math.min(99, variant.stock)}.` : "This color is sold out.");
  if (personalization && !p.personalization) throw new Error("Personalization is unavailable for this product.");
  if (p.personalization && Array.from(personalization).length > p.personalization.limit) throw new Error(`Use ${p.personalization.limit} characters or fewer.`);
  const price = p.price + variant.adjustment + (personalization ? p.personalization!.surcharge : 0);
  return { variant, personalization, price, total: price * quantity };
}
