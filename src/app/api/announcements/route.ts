import { loadAnnouncement } from "@/lib/announcements-server";
import { unstable_rethrow } from "next/navigation";
export async function GET(request: Request) {
  void request.url;
  try { return Response.json({ announcement: await loadAnnouncement() }, { headers: { "Cache-Control": "no-store" } }); }
  catch (error) { unstable_rethrow(error); return Response.json({ announcement: null }, { status: 503, headers: { "Cache-Control": "no-store" } }); }
}
