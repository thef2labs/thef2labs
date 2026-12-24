import { cookies } from "next/headers";
import { requireStaff, adminFailure, adminReply } from "@/lib/admin/operations-server";
import { text } from "@/lib/admin/operations-rules";
import { readJsonObject } from "@/lib/request-json";
import { readEnvironment } from "@/lib/environment";
export async function POST(request: Request) {
  try {
    const { user } = await requireStaff(request);
    const body = await readJsonObject(request, 1024), query = text(body.query ?? "", 160);
    (await cookies()).set("f2_admin_order_search", Buffer.from(JSON.stringify({ userId: user.id, query })).toString("base64url"), { httpOnly: true, secure: readEnvironment().origin.startsWith("https:"), sameSite: "strict", path: "/admin", maxAge: query ? 900 : 0 });
    return adminReply({ ok: true });
  } catch (error) { return adminFailure(error); }
}
