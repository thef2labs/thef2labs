import { products, type Product } from "./catalog";

// Owner-supplied imagery. Commercial specifications are deliberately unset.
// These are inquiry listings, never zero-price SKUs or stock assertions.
const pending = { inquiryOnly: true, active: true, price: 0, variants: [], material: "", dimensions: "", contents: "", created: "2026-12-23" } satisfies Partial<Product>;
const photo = (name: string, extension: "jpg" | "png" = "jpg") => `/images/real-models/${name}.${extension}`;
export const realModels: Product[] = [
  { ...pending, id: "real-sculpture-stand", slug: "sculpture-controller-stand", name: "Sculpture Controller Stand", category: "gaming", summary: "A sculptural home for your controller.", description: "A kneeling figure holds your controller between sessions. See the front, side and rear views, plus a pair of stands on a real desk. Ask us about the finish, dimensions and fit for your controller before ordering. Controllers shown are photography props.", images: [photo("sculpture-stand-front"), photo("sculpture-stand-side"), photo("sculpture-stand-rear"), photo("sculpture-stands-desk")] },
  { ...pending, id: "real-monkey-hanger", slug: "monkey-banana-hanger", name: "Monkey Banana Hanger", category: "home", summary: "A playful little helper for the kitchen.", description: "A monkey-shaped hanger photographed holding bananas from a kitchen handle. Explore both views and tell us where you would like to use yours. We will confirm dimensions, mounting fit and pricing with you.", images: [photo("monkey-hanger-close"), photo("monkey-hanger-kitchen")] },
  { ...pending, id: "real-keychain-cases", slug: "patterned-keychain-cases", name: "Patterned Keychain Cases", category: "lifestyle", summary: "Small cases with plenty of personality.", description: "Textured cylindrical cases in a mix of patterns and colors, with looped lids. The group photo shows the different designs; the detail photo shows the blue case open. Tell us which design caught your eye and what you plan to carry. We will confirm the size, finish and price.", images: [photo("keychain-cases-group"), photo("keychain-case-detail")] },
  { ...pending, id: "real-ripple-device-stand", slug: "ripple-device-stand", name: "Ripple Device Stand", category: "lifestyle", summary: "A bold place for your everyday devices.", description: "A ribbed upright stand with stepped sections, shown on its own and with a laptop. Explore three views of the red finish. Ask us to confirm slot widths, dimensions and fit for your device before ordering. The laptop shown is a styling prop.", images: [photo("ripple-device-stand-front", "png"), photo("ripple-device-stand-with-laptop", "png"), photo("ripple-device-stand-angle", "png")] },
  { ...pending, id: "real-curious-cat", slug: "curious-cat-figure", name: "Curious Cat Figure", category: "home", summary: "A little character for your desk or shelf.", description: "A wide-eyed cat with a curled tail, shown in red and black. The red image shows it perched on a mug; the black image shows the figure on its own. Ask us about dimensions, available colors and pricing. The mug shown is a styling prop.", images: [photo("curious-cat-red", "png"), photo("curious-cat-black", "png")] },
  { ...pending, id: "real-twist-table-lamp", slug: "twist-table-lamp", name: "Twist Table Lamp", category: "home", summary: "A bold twist on a warmer corner.", description: "An orange spiral-ribbed shade over a dark rounded base, shown illuminated on a bedside table. Ask us to confirm dimensions, lighting components, included parts and pricing before ordering.", images: [photo("twist-table-lamp")] },
  { ...pending, id: "real-fluted-glow-lamp", slug: "fluted-glow-lamp", name: "Fluted Glow Lamp", category: "home", summary: "Soft curves. A little more glow.", description: "A softly rounded, vertically fluted shade over a dark cylindrical base, shown with a warm glow. Ask us to confirm dimensions, lighting components, included parts and pricing before ordering.", images: [photo("fluted-glow-lamp")] },
];

export function withRealModels(published: Product[]): Product[] {
  // Keep the credential-free test assortment separate; only hide the exact
  // six development seed listings. Existing order records remain untouched.
  const actual = published.filter(p => !products.some(sample => p.slug === sample.slug && p.name === `Sample - ${sample.name}`));
  const publishedSlugs = new Set(actual.map(p => p.slug));
  return [...realModels.filter(p => !publishedSlugs.has(p.slug)), ...actual];
}
