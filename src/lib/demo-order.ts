export type DemoOrder = { id: string; created: string; total: number; items: { name: string; variant: string; text: string; quantity: number; unit: number; total: number; image: string }[] };
export const demoOrderKey = "f2labs.demo-order";
export const demoOrderEvent = "f2labs:demo-order";
export function saveDemoOrder(order: DemoOrder) {
  sessionStorage.setItem(demoOrderKey, JSON.stringify(order));
  window.dispatchEvent(new Event(demoOrderEvent));
}
export function clearDemoOrder() {
  try { sessionStorage.removeItem(demoOrderKey); } catch { /* Storage may be disabled. */ }
  window.dispatchEvent(new Event(demoOrderEvent));
}
