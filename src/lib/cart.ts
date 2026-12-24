import { configuration, getProduct, products, type Product } from "./catalog";
export type CartLine = { slug: string; variantId: string; text: string; quantity: number };
export type PricedLine = CartLine & { key: string; product: Product; variantName: string; price: number; total: number; available: boolean };
export function lineKey(line: CartLine) { return JSON.stringify([line.slug, line.variantId, line.text.trim()]); }
export function priceLine(line: CartLine, catalog: Product[] = products): PricedLine {
  const product = getProduct(line.slug, catalog);
  if (!product) throw new Error("A product is no longer available.");
  const selected = configuration(product, line.variantId, line.text, line.quantity, true);
  return { ...line, text: selected.personalization, key: lineKey(line), product, variantName: selected.variant.name, price: selected.price, total: selected.total, available: selected.variant.stock >= line.quantity };
}
export function validateCart(lines: CartLine[], catalog: Product[] = products, allowUnavailable = false) {
  const totals = new Map<string, number>();
  for (const line of lines) {
    const priced = priceLine(line, catalog);
    const variantKey = `${line.slug}/${line.variantId}`;
    const quantity = (totals.get(variantKey) ?? 0) + line.quantity;
    const stock = priced.product.variants.find(v => v.id === line.variantId)!.stock;
    if (!allowUnavailable && quantity > stock) throw new Error(`Only ${stock} units of ${priced.variantName} are available across all personalizations.`);
    totals.set(variantKey, quantity);
  }
  return lines;
}
export function addLine(lines: CartLine[], incoming: CartLine, catalog: Product[] = products) {
  const normalized = { ...incoming, text: incoming.text.trim() };
  const found = lines.find(line => lineKey(line) === lineKey(normalized));
  const next = { ...normalized, quantity: normalized.quantity + (found?.quantity ?? 0) };
  const priced = priceLine(next, catalog);
  configuration(priced.product, next.variantId, next.text, next.quantity);
  const merged = found ? lines.map(line => lineKey(line) === lineKey(next) ? next : line) : [...lines, next];
  validateCart(merged, catalog, true);
  validateCart(merged.filter(line => line.slug === next.slug && line.variantId === next.variantId), catalog);
  return merged;
}
export function restoreCart(raw: string | null, catalog: Product[] = products) {
  const result: CartLine[] = [];
  let notice = "";
  try {
    const values: unknown = JSON.parse(raw ?? "[]");
    if (!Array.isArray(values) || values.length > 100) throw new Error();
    for (const value of values) {
      try {
        if (!value || typeof value !== "object" || typeof value.slug !== "string" || typeof value.variantId !== "string" || typeof value.text !== "string" || typeof value.quantity !== "number") throw new Error();
        const line = { slug: value.slug, variantId: value.variantId, text: value.text, quantity: value.quantity };
        const index = result.findIndex(saved => lineKey(saved) === lineKey(line));
        const normalized = { ...line, text: line.text.trim(), quantity: line.quantity + (index >= 0 ? result[index].quantity : 0) };
        priceLine(normalized, catalog);
        if (index >= 0) result[index] = normalized; else result.push(normalized);
      } catch { notice = "Some saved items are unavailable or invalid and were removed. Please review your cart."; }
    }
  } catch { notice = "Your saved cart could not be restored. You can start a new cart."; }
  try { validateCart(result, catalog); } catch { notice = "Some items need a stock check. You can resume a pending checkout from your order history."; }
  return { lines: result, notice };
}
