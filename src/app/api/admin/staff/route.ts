import { revalidatePath } from "next/cache";
import { requireStaff, adminReply, adminData, adminFailure } from "@/lib/admin/operations-server";
import { integer, text, uuid, OperationError } from "@/lib/admin/operations-rules";
import { readJsonObject } from "@/lib/request-json";

export async function GET() {
  try {
    const { client } = await requireStaff(undefined, ["owner"]);
    return adminReply(adminData<object>(await client.rpc("admin_staff_directory")));
  } catch (error) { return adminFailure(error); }
}

export async function POST(request: Request) {
  try {
    const { client } = await requireStaff(request, ["owner"]);
    const body = await readJsonObject(request, 4096);
    const action = text(body.action, 30, 1);
    if (!["invite", "role", "revoke", "cancel_invite"].includes(action)) throw new OperationError("Unknown staff action.");
    const role = action === "invite" || action === "role" ? text(body.role, 20, 1) : null;
    if (role !== null && !["owner", "manager", "support"].includes(role)) throw new OperationError("Choose a staff role.");
    const email = action === "invite" ? text(body.email, 254, 3).toLowerCase() : null;
    if (email !== null && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new OperationError("Enter a valid email address.");
    const result = adminData<object>(await client.rpc("admin_manage_staff", {
      p_request_id: uuid(body.requestId), p_action: action,
      p_target_id: action === "invite" ? null! : uuid(body.id),
      p_email: email ?? null!, p_role: role ?? null!,
      p_expected_version: action === "invite" ? null! : integer(body.version, 1, Number.MAX_SAFE_INTEGER),
    }));
    revalidatePath("/admin", "page");
    return adminReply({ ok: true, ...result });
  } catch (error) { return adminFailure(error); }
}
