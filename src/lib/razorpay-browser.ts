export type RazorpayResult = { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string };
type Options = { key: string; amount: number; currency: string; name: string; description: string; order_id: string; handler: (result: RazorpayResult) => void; prefill: { name: string; email: string; contact: string }; theme: { color: string }; modal: { ondismiss: () => void } };
type Instance = { open: () => void; close: () => void; on: (event: string, handler: () => void) => void };
declare global { interface Window { Razorpay?: new (options: Options) => Instance } }
let loading: Promise<void> | null = null;
export function loadRazorpay() {
  if (window.Razorpay) return Promise.resolve();
  if (loading) return loading;
  loading = new Promise<void>((resolve, reject) => {
    const script = document.createElement("script"); script.src = "https://checkout.razorpay.com/v1/checkout.js"; script.async = true;
    const fail = () => { script.remove(); loading = null; reject(new Error("The secure payment window could not load. Please retry; your details are still here.")); };
    const timer = setTimeout(fail, 15000);
    script.onload = () => { clearTimeout(timer); if (window.Razorpay) resolve(); else fail(); };
    script.onerror = () => { clearTimeout(timer); fail(); };
    document.head.appendChild(script);
  });
  return loading;
}
