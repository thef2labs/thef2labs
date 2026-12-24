import nextEnv from "@next/env";
import { fileURLToPath } from "node:url";
import { setTimeout } from "node:timers/promises";
nextEnv.loadEnvConfig(fileURLToPath(new URL("../", import.meta.url)), true, { info() {}, error() {} });
const origin = process.env.PAYMENT_WORKER_ORIGIN ?? "http://127.0.0.1:3100";
if (!/^http:\/\/127\.0\.0\.1:\d{4,5}$/.test(origin) || !process.env.CRON_SECRET) throw new Error("Configure a loopback worker origin and CRON_SECRET.");
do {
  try {
    const response = await fetch(origin + "/api/jobs/payments", { method: "POST", headers: { Authorization: `Bearer ${process.env.CRON_SECRET}` }, signal: AbortSignal.timeout(90000) });
    if (!response.ok) throw new Error();
    const result = await response.json();
    console.log(JSON.stringify({ expired: result.expired, processed: result.processed, retried: result.retried }));
  } catch { console.error("Payment maintenance deferred; durable records will be retried. Check the local server and worker configuration."); if (!process.argv.includes("--watch")) process.exitCode = 1; }
  if (!process.argv.includes("--watch")) break;
  await setTimeout(30000);
} while (true);
