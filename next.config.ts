import type { NextConfig } from "next";
import { localAccountRedirects } from "./src/lib/auth-rules";

const nextConfig: NextConfig = {
  distDir: process.env.PLAYWRIGHT_FIXTURE_SERVER === "1" ? ".next-e2e" : ".next",
  env: { F2_BUILD_STOREFRONT_MODE: process.env.STOREFRONT_MODE ?? "fixture" },
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  async redirects() {
    return localAccountRedirects(process.env.APP_ORIGIN, process.env.STOREFRONT_MODE === "connected" && (process.env.APP_ENV ?? "local") === "local");
  },
  async headers() {
    return ["/admin/:path*", "/account/:path*", "/checkout/:path*", "/api/account/:path*", "/api/admin/:path*", "/api/auth/:path*", "/api/checkout/:path*", "/api/payments/:path*", "/api/jobs/:path*"].map(source => ({ source, headers: [
      { key: "Cache-Control", value: "private, no-store" },
      { key: "X-Robots-Tag", value: "noindex, nofollow" },
    ] }));
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
