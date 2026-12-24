import { assessReadiness } from "@/lib/readiness";
export function GET(request: Request) {
  // Request access keeps this probe out of prerendering with Cache Components.
  void request.url;
  const result = assessReadiness();
  return Response.json({ version: result.version, status: result.ready ? "ready" : "not_ready" }, {
    status: result.ready ? 200 : 503,
    headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" },
  });
}
