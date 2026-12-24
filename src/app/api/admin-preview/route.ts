import { isAdminPreview, readEnvironment } from "@/lib/environment";
import { launchInputDefinitions, launchInputs } from "@/lib/launch-inputs";
import { assessReadiness } from "@/lib/readiness";
import { samplePeriod } from "@/lib/admin/fixtures";
import { previewSession } from "@/lib/admin/preview-store";
import { AdminError, requirePermission } from "@/lib/admin/service";
import type { AdminCommand, Role } from "@/lib/admin/types";

const privateHeaders = { "Cache-Control": "private, no-store, max-age=0", "X-Robots-Tag": "noindex, nofollow", Vary: "Cookie" };
function boundary(request: Request) {
  if (!isAdminPreview(readEnvironment())) throw new AdminError("Admin preview is unavailable in this environment.", 404);
  const url = new URL(request.url);
  const role = url.searchParams.get("role") ?? "owner";
  if (!["owner", "manager", "support"].includes(role)) throw new AdminError("Choose a valid preview role.");
  return { url, role: role as Role };
}
function errorResponse(error: unknown) {
  return Response.json({ error: error instanceof AdminError ? error.message : "Preview unavailable. Retry in a moment." }, { status: error instanceof AdminError ? error.status : 503, headers: privateHeaders });
}
function sameOrigin(request: Request) {
  // Compare the configured browser origin, not Next's internal request URL.
  if (request.headers.get("origin") !== readEnvironment().origin || request.headers.get("sec-fetch-site") === "cross-site") throw new AdminError("Open the admin preview on this site's configured APP_ORIGIN before making changes.", 403);
}

export async function GET(request: Request) {
  try {
    const { url, role } = boundary(request);
    const view = url.searchParams.get("view") ?? "overview";
    const id = url.searchParams.get("id");
    const session = previewSession(request);
    let data;
    if (view === "overview") data = session.service.overview(role, url.searchParams.get("from") ?? samplePeriod.from, url.searchParams.get("to") ?? samplePeriod.to);
    else if (view === "settings") {
      requirePermission(role, "settings");
      data = { readiness: assessReadiness(), inputs: launchInputDefinitions.map(([key, label, owner]) => ({ key, label, owner, approval: launchInputs[key] })) };
    } else if (view === "staff") {
      requirePermission(role, "staff");
      data = { status: "Staff authentication and MFA are not connected. The role selector is a preview simulation only." };
    } else if (id) data = session.service.detail(role, view, id);
    else data = session.service.list(role, view, Object.fromEntries(url.searchParams));
    return Response.json(data, { headers: { ...privateHeaders, "Set-Cookie": session.cookie } });
  } catch (error) { return errorResponse(error); }
}

export async function POST(request: Request) {
  try {
    const { role } = boundary(request);
    sameOrigin(request);
    if (!request.headers.get("content-type")?.startsWith("application/json")) throw new AdminError("Send a JSON request.", 415);
    const raw = await request.text();
    if (new TextEncoder().encode(raw).length > 16_384) throw new AdminError("Preview request is too large.", 413);
    let command: AdminCommand;
    try { command = JSON.parse(raw); } catch { throw new AdminError("Invalid JSON request."); }
    const session = previewSession(request);
    const result = session.service.execute(role, command);
    return Response.json(result, { headers: { ...privateHeaders, "Set-Cookie": session.cookie } });
  } catch (error) { return errorResponse(error); }
}

export async function DELETE(request: Request) {
  try {
    boundary(request); sameOrigin(request);
    previewSession(request).reset();
    return Response.json({ message: "This browser's sample changes were reset." }, { headers: { ...privateHeaders, "Set-Cookie": "f2labs_admin_preview=; Path=/api/admin-preview; HttpOnly; SameSite=Strict; Max-Age=0" } });
  } catch (error) { return errorResponse(error); }
}
