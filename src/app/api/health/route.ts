export function GET() {
  return Response.json({ version: 1, status: "ok" }, { headers: { "Cache-Control": "no-store" } });
}
