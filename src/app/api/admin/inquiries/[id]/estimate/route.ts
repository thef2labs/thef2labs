import { requireStaff, adminData, adminFailure, adminReply } from "@/lib/admin/operations-server";
import { uuid, integer, text, OperationError } from "@/lib/admin/operations-rules";
import { readJsonObject } from "@/lib/request-json";
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { client } = await requireStaff(request, ["owner", "manager"]);
    const id = uuid((await context.params).id), body = await readJsonObject(request, 6000);
    if (typeof body.amount !== "string" || !/^\d{1,8}(?:\.\d{1,2})?$/.test(body.amount)) throw new OperationError("Enter an estimate in INR with up to two decimal places.");
    const [whole, fractional = ""] = body.amount.split("."), amount = Number(whole) * 100 + Number(fractional.padEnd(2, "0"));
    const estimate = adminData(await client.rpc("save_print_estimate", { p_inquiry_id: id, p_expected_version: integer(body.version, 0, Number.MAX_SAFE_INTEGER), p_amount_paise: integer(amount, 1, 1000000000), p_lead_time: text(body.leadTime, 200, 1), p_notes: text(body.notes ?? "", 2000) }));
    return adminReply({ estimate });
  } catch (error) { return adminFailure(error); }
}
