import type { StorefrontMode } from "./config";

export type ApplicationEnvironment = "local" | "preview" | "staging" | "production";
export type PaymentMode = "disabled" | "test" | "live";
export type Environment = {
  application: ApplicationEnvironment;
  mode: StorefrontMode;
  payment: PaymentMode;
  purchasesEnabled: boolean;
  origin: string;
  projectRef: string | null;
};
type Variables = Record<string, string | undefined>;
const configured = (value: string | undefined) => Boolean(value?.trim() && !/replace|your-project/i.test(value));

export function readEnvironment(env: Variables = process.env): Environment {
  if (env.VERCEL_ENV && !env.APP_ENV) throw new Error("APP_ENV must be explicit on a hosted deployment.");
  const application = env.APP_ENV ?? "local";
  const mode = env.STOREFRONT_MODE ?? "fixture";
  if (env === process.env && process.env.F2_BUILD_STOREFRONT_MODE && mode !== process.env.F2_BUILD_STOREFRONT_MODE) throw new Error("Storefront mode differs from the compiled application. Rebuild before changing data modes.");
  const payment = env.PAYMENT_MODE ?? "disabled";
  const purchases = env.PURCHASES_ENABLED ?? "false";
  if (!["local", "preview", "staging", "production"].includes(application)) throw new Error("APP_ENV must be local, preview, staging or production.");
  if (!["fixture", "connected"].includes(mode)) throw new Error("STOREFRONT_MODE must be fixture or connected.");
  if (!["disabled", "test", "live"].includes(payment)) throw new Error("PAYMENT_MODE must be disabled, test or live.");
  if (!["true", "false"].includes(purchases)) throw new Error("PURCHASES_ENABLED must be true or false.");
  const purchasesEnabled = purchases === "true";
  const production = application === "production";
  const paymentKey = env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
  if (!production && (payment === "live" || paymentKey?.startsWith("rzp_live_"))) throw new Error("Live payment credentials are forbidden outside production.");
  if ((production || application === "staging") && mode === "fixture") throw new Error("Fixture data is permitted only in local/preview environments.");
  if (mode === "fixture" && (payment !== "disabled" || purchasesEnabled)) throw new Error("Fixture mode requires disabled payments and purchases.");
  if (production && payment === "test") throw new Error("Production cannot use test payments.");
  if (application === "staging" && payment !== "test") throw new Error("Staging requires test payment mode.");
  if (purchasesEnabled && payment === "disabled") throw new Error("Purchases require an enabled payment mode.");
  if (production && purchasesEnabled && !configured(env.COMMERCE_LAUNCH_APPROVAL)) throw new Error("Live purchasing requires a recorded COMMERCE_LAUNCH_APPROVAL. Keys alone do not authorize launch.");

  let origin: URL;
  try { origin = new URL(env.APP_ORIGIN ?? "http://localhost:3000"); }
  catch { throw new Error("APP_ORIGIN must be a valid absolute origin."); }
  if (origin.username || origin.password || origin.pathname !== "/" || origin.search || origin.hash ||
      !["http:", "https:"].includes(origin.protocol) || (application !== "local" && origin.protocol !== "https:")) {
    throw new Error("APP_ORIGIN must be an origin without credentials, path or query; hosted environments require HTTPS.");
  }
  if (application !== "local" && !configured(env.APP_ORIGIN)) throw new Error("APP_ORIGIN must be explicit outside local development.");

  let projectRef: string | null = null;
  if (mode === "connected") {
    const required = ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "SUPABASE_SECRET_KEY", "SUPABASE_PROJECT_REF"];
    if (application !== "local") required.push("PRODUCTION_SUPABASE_PROJECT_REF");
    if (payment !== "disabled") required.push("NEXT_PUBLIC_RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET", "RAZORPAY_WEBHOOK_SECRET");
    const missing = required.filter(key => !configured(env[key]));
    if (missing.length) throw new Error(`Connected storefront configuration is incomplete: ${missing.join(", ")}. Connected writes never fall back to demonstrations.`);
    let serviceUrl: URL;
    try { serviceUrl = new URL(env.NEXT_PUBLIC_SUPABASE_URL!); }
    catch { throw new Error("NEXT_PUBLIC_SUPABASE_URL must be a valid HTTPS project URL."); }
    projectRef = env.SUPABASE_PROJECT_REF!;
    if (!/^[a-z0-9-]+$/.test(projectRef) || serviceUrl.origin !== `https://${projectRef}.supabase.co` || serviceUrl.pathname !== "/" || serviceUrl.search || serviceUrl.hash || serviceUrl.username || serviceUrl.password) {
      throw new Error("Supabase URL does not match the approved SUPABASE_PROJECT_REF.");
    }
    if (!production && projectRef === env.PRODUCTION_SUPABASE_PROJECT_REF) throw new Error("Nonproduction cannot use the production Supabase project.");
    if (production && projectRef !== env.PRODUCTION_SUPABASE_PROJECT_REF) throw new Error("Production project identity does not match the approved production project.");
    if (payment !== "disabled" && !paymentKey!.startsWith(payment === "live" ? "rzp_live_" : "rzp_test_")) throw new Error("Payment key does not match PAYMENT_MODE.");
  }
  return { application: application as ApplicationEnvironment, mode: mode as StorefrontMode, payment: payment as PaymentMode, purchasesEnabled, origin: origin.origin, projectRef };
}

export function isAdminPreview(environment: Environment) {
  return environment.mode === "fixture" && ["local", "preview"].includes(environment.application);
}
