import { revalidateTag } from "next/cache";
import { requireStaff, adminData, adminReply, adminFailure } from "@/lib/admin/operations-server";
import { parseAnnouncement } from "@/lib/announcements";
import { integer, uuid } from "@/lib/admin/operations-rules";
import { readJsonObject } from "@/lib/request-json";
import type { Json } from "@/lib/supabase/database.types";
export async function GET() {
  try {
    const { client } = await requireStaff(undefined, ["owner", "manager"]);
    return adminReply({ announcement: adminData(await client.from("storefront_announcement_settings").select("*").single()) });
  } catch (error) { return adminFailure(error); }
}
export async function POST(request: Request) {
  try {
    const { client } = await requireStaff(request, ["owner", "manager"]);
    const body = await readJsonObject(request, 8192);
    const settings = parseAnnouncement(body.settings);
    const result = adminData(await client.rpc("admin_save_announcement", { p_request_id: uuid(body.requestId), p_expected_version: integer(body.version, 1, Number.MAX_SAFE_INTEGER), p_settings: settings as unknown as Json }));
    revalidateTag("storefront-announcement", { expire: 0 });
    return adminReply({ ok: true, data: result });
  } catch (error) { return adminFailure(error); }
}
