"use client";
import { createContext, useCallback, useContext, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { addLine, lineKey, priceLine, restoreCart, validateCart, type CartLine } from "@/lib/cart";
import { products as fixtures, type Product } from "@/lib/catalog";
import type { StorefrontMode } from "@/lib/config";
import { defaultShippingPolicy, type ShippingPolicy } from "@/lib/shipping";
import type { PaymentMode } from "@/lib/environment";

function createCart(catalog: Product[], mode: StorefrontMode) {
  let snapshot = { lines: [] as CartLine[], notice: "", ready: false };
  const server = snapshot;
  const listeners = new Set<() => void>();
  const key = mode === "fixture" ? "f2labs.cart.v1" : "f2labs.cart.connected.v1";
  let initialized = false;
  const emit = () => listeners.forEach(fn => fn());
  return {
    get: () => snapshot,
    server: () => server,
    subscribe(fn: () => void) {
      listeners.add(fn);
      if (!initialized) {
        initialized = true;
        try { snapshot = { ...restoreCart(localStorage.getItem(key), catalog), ready: true }; }
        catch { snapshot = { ...snapshot, ready: true, notice: "Browser storage is unavailable. Your cart will last for this visit." }; }
        emit();
      }
      return () => { listeners.delete(fn); };
    },
    write(lines: CartLine[]) {
      validateCart(lines, catalog, true);
      let notice = snapshot.notice;
      try { localStorage.setItem(key, JSON.stringify(lines)); }
      catch { notice = "Browser storage is unavailable. Your cart will last for this visit."; }
      snapshot = { lines, notice, ready: true }; emit();
    },
  };
}
type Overlay = "cart" | "search" | "menu" | null;
type Store = { catalog: Product[]; mode: StorefrontMode; canCheckout: boolean; paymentMode: PaymentMode; shippingPolicy: ShippingPolicy | null; cart: ReturnType<typeof createCart>; overlay: Overlay; open: (name: Overlay) => void; close: () => void; add: (line: CartLine) => void };
const Context = createContext<Store | null>(null);
export function StoreProvider({ children, catalog = fixtures, mode = "fixture", canCheckout = mode === "fixture", paymentMode = "disabled", shippingPolicy = defaultShippingPolicy }: { children: ReactNode; catalog?: Product[]; mode?: StorefrontMode; canCheckout?: boolean; paymentMode?: PaymentMode; shippingPolicy?: ShippingPolicy | null }) {
  const [overlay, setOverlay] = useState<Overlay>(null);
  const cart = useMemo(() => createCart(catalog, mode), [catalog, mode]);
  return <Context.Provider value={{ catalog, mode, canCheckout, paymentMode, shippingPolicy, cart, overlay, open: setOverlay, close: () => setOverlay(null), add: line => { cart.write(addLine(cart.get().lines, line, catalog)); setOverlay("cart"); } }}>{children}</Context.Provider>;
}
export function useStore() { const value = useContext(Context); if (!value) throw new Error("StoreProvider is required"); return value; }
export function useCart() {
  const { cart, catalog } = useStore();
  const state = useSyncExternalStore(cart.subscribe, cart.get, cart.server);
  const lines = state.lines.map(line => priceLine(line, catalog));
  const consume = useCallback((purchased: { slug: string; variantId: string; personalization: string; quantity: number }[]) => {
    const remaining = new Map<string, number>(); purchased.forEach(item => { const id = lineKey({ ...item, text: item.personalization }); remaining.set(id, (remaining.get(id) ?? 0) + item.quantity); });
    cart.write(cart.get().lines.flatMap(line => { const id = lineKey(line), used = Math.min(line.quantity, remaining.get(id) ?? 0); remaining.set(id, (remaining.get(id) ?? 0) - used); return line.quantity > used ? [{ ...line, quantity: line.quantity - used }] : []; }));
  }, [cart]);
  return { ...state, lines, subtotal: lines.reduce((sum, line) => sum + line.total, 0), count: lines.reduce((sum, line) => sum + line.quantity, 0),
    update: (id: string, quantity: number) => { const next = state.lines.map(line => lineKey(line) === id ? { ...line, quantity } : line); if (quantity > (state.lines.find(line => lineKey(line) === id)?.quantity ?? 0)) validateCart(next, catalog); cart.write(next); },
    remove: (id: string) => cart.write(state.lines.filter(line => lineKey(line) !== id)),
    clear: () => cart.write([]),
    consume,
  };
}
