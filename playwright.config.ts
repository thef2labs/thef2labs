import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  workers: 2,
  reporter: "list",
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3101",
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "chrome",
      use: { ...devices["Desktop Chrome"], channel: "chrome" },
    },
  ],
  webServer: process.env.PLAYWRIGHT_BASE_URL ? undefined : {
    command: "npm run dev -- --hostname 127.0.0.1 --port 3101",
    env: { APP_ENV: "local", APP_ORIGIN: "http://127.0.0.1:3101", STOREFRONT_MODE: "fixture", PAYMENT_MODE: "disabled", PURCHASES_ENABLED: "false", PLAYWRIGHT_FIXTURE_SERVER: "1", NEXT_PUBLIC_RAZORPAY_KEY_ID: "", SUPABASE_SECRET_KEY: "", NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "" },
    url: "http://127.0.0.1:3101",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
