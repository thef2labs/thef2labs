export function safeReturnPath(value: unknown) {
  if (typeof value !== "string" || value.length > 300 || /[\\\x00-\x20%?#]/.test(value)) return "/collections";
  return /^\/(?:collections(?:\/[a-z0-9-]+)?|account(?:\/(?:security|addresses|orders(?:\/[a-zA-Z0-9-]+)?))?|checkout|admin(?:\/[a-zA-Z0-9/-]+)?)$/.test(value) ? value : "/collections";
}

export function sameOrigin(request: Request, canonicalOrigin = process.env.APP_ORIGIN) {
  try {
    const expected = new URL(canonicalOrigin || request.url).origin;
    return request.headers.get("origin") === expected && request.headers.get("sec-fetch-site") !== "cross-site";
  } catch { return false; }
}

export const privateHeaders = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow" };

/** Native host redirects preserve absolute destinations between local aliases. */
export function localAccountRedirects(origin: string | undefined, enabled: boolean) {
  if (!enabled || !origin) return [];
  try {
    const canonical = new URL(origin);
    if (!["localhost", "127.0.0.1"].includes(canonical.hostname) || !["http:", "https:"].includes(canonical.protocol) || canonical.username || canonical.password || canonical.pathname !== "/" || canonical.search || canonical.hash) return [];
    const alternate = canonical.hostname === "localhost" ? "127\\.0\\.0\\.1" : "localhost";
    return ["account", "admin", "checkout"].map(section => ({ source: `/${section}/:path*`, has: [{ type: "host" as const, value: alternate }], destination: `${canonical.origin}/${section}/:path*`, permanent: false as const }));
  } catch { return []; }
}
