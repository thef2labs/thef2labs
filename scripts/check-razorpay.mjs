import nextEnv from "@next/env";
import { fileURLToPath } from "node:url";

nextEnv.loadEnvConfig(fileURLToPath(new URL("../", import.meta.url)), true, { info() {}, error() {} });

try {
  const keyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID?.trim();
  const secret = process.env.RAZORPAY_KEY_SECRET?.trim();
  if (keyId?.startsWith("rzp_live_")) {
    throw new Error("Live Razorpay credentials detected. No API request was sent. Replace them with Test Mode credentials for development.");
  }
  if (!keyId?.startsWith("rzp_test_") || !secret || /replace|placeholder/i.test(keyId + secret)) {
    throw new Error("Configure NEXT_PUBLIC_RAZORPAY_KEY_ID (rzp_test_...) and RAZORPAY_KEY_SECRET in .env.local.");
  }
  if (!["local", "preview"].includes(process.env.APP_ENV ?? "local")) {
    throw new Error("This credential check is restricted to local/preview development.");
  }
  let response;
  try {
    // Read-only authentication check; never create an order, payment or refund.
    response = await fetch("https://api.razorpay.com/v1/orders?count=1", {
      headers: { Authorization: `Basic ${Buffer.from(`${keyId}:${secret}`).toString("base64")}`, Accept: "application/json" },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(15000),
    });
  } catch { throw new Error("Could not reach Razorpay for the read-only check. No write was attempted."); }
  if (!response.ok) throw new Error(`Razorpay Test Mode authentication check failed (HTTP ${response.status}). Check the matching Key ID and Key Secret.`);
  // Do not print provider records or response bodies, which may contain personal data.
  await response.body?.cancel();
  console.log("Razorpay Test Mode credentials accepted. Read-only API check passed; no order, payment or refund was created.");
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
