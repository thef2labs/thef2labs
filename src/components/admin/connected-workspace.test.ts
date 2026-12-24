import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, it, vi } from "vitest";
import { ConnectedAdmin } from "./connected-workspace";
import { staffSession } from "@/lib/supabase/session";

vi.mock("@/lib/supabase/session", () => ({ staffSession: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }), usePathname: () => "/admin", redirect: (path: string) => { throw new Error(`redirect:${path}`); }, notFound: () => { throw new Error("not-found"); } }));

const query = vi.fn();
const rpc = vi.fn();
function session(role: "owner" | "manager" | "support" | null, mfa = true) {
  const value = { client: { from: query, rpc } as never, user: { id: "synthetic-user", email: "staff@f2labs.invalid" } as never, staff: role && mfa ? { user_id: "synthetic-user", role, status: "active" } : null, mfa, eligible: role !== null };
  vi.mocked(staffSession).mockResolvedValue(value);
  return value;
}
beforeEach(() => { vi.clearAllMocks(); rpc.mockResolvedValue({ data: false, error: null }); });

it("lets Support read the full brief safely without exposing catalog controls or submission receipts", async () => {
  session("support");
  const brief = '<img src=x onerror="alert(1)">\nSecond line of the brief.';
  const select = vi.fn(() => ({ order() { return this; }, limit: async () => ({ data: [{ id: "inquiry-id", name: "Test customer", email: "test@f2labs.invalid", subject: "Bulk parts", message: brief, inquiry_type: "bulk_order", organization: "Test studio", phone: "9000000000", quantity: 24, use_case: "Reselling", requested_date: "2027-01-05", created_at: "2026-12-22T00:00:00Z", status: "new", row_version: 1 }], error: null }) }));
  query.mockReturnValue({ select });
  const html = renderToStaticMarkup(await ConnectedAdmin({ path: ["inquiries"], environment: "local" }));
  expect(query).toHaveBeenCalledExactlyOnceWith("inquiries");
  expect(select).toHaveBeenCalledWith(expect.stringContaining("message"));
  expect(select).not.toHaveBeenCalledWith(expect.stringContaining("submission_key"));
  expect(html).toContain("Test studio");
  expect(html).toContain("Reselling");
  expect(html).toContain("24");
  expect(html).toContain("2027-01-05 (subject to confirmation)");
  expect(html).toContain("&lt;img");
  expect(html).not.toContain('<img src="x"');
  expect(html).not.toContain('href="/admin/products"');
  expect(html).not.toContain('href="/admin/staff"');
});

it("does not query operational records before MFA verification", async () => {
  session("owner", false);
  const html = renderToStaticMarkup(await ConnectedAdmin({ path: ["inquiries"], environment: "local" }));
  expect(html).toContain("One more check.");
  expect(query).not.toHaveBeenCalled();
});

it.each([false, true])("redirects non-staff before staff setup or operational queries (MFA: %s)", async mfa => {
  session(null, mfa);
  await expect(ConnectedAdmin({ path: ["inquiries"], environment: "local" })).rejects.toThrow("redirect:/account");
  expect(query).not.toHaveBeenCalled();
  expect(rpc).toHaveBeenCalledExactlyOnceWith("accept_staff_invitation");
});

it("denies a Manager's direct request for the Owner staff workspace", async () => {
  session("manager");
  const html = renderToStaticMarkup(await ConnectedAdmin({ path: ["staff"], environment: "local" }));
  expect(html).toContain("This workspace is unavailable.");
  expect(query).not.toHaveBeenCalled();
});

it("rechecks an accepted invitation and still requires MFA before operational reads", async () => {
  const active = session("support", false);
  vi.mocked(staffSession).mockResolvedValueOnce({ ...active, eligible: false });
  rpc.mockResolvedValue({ data: true, error: null });
  const html = renderToStaticMarkup(await ConnectedAdmin({ path: [], environment: "local" }));
  expect(html).toContain("One more check.");
  expect(staffSession).toHaveBeenCalledTimes(2);
  expect(query).not.toHaveBeenCalled();
});

it("does not grant access when invitation acceptance cannot be verified", async () => {
  session(null, false);
  rpc.mockResolvedValue({ data: null, error: { message: "unavailable" } });
  await expect(ConnectedAdmin({ path: [], environment: "local" })).rejects.toThrow("Staff invitation could not be checked");
  expect(query).not.toHaveBeenCalled();
});

it("does not trust an acceptance result after the membership was revoked", async () => {
  session(null, true);
  rpc.mockResolvedValue({ data: true, error: null });
  await expect(ConnectedAdmin({ path: [], environment: "local" })).rejects.toThrow("redirect:/account");
  expect(staffSession).toHaveBeenCalledTimes(2);
  expect(query).not.toHaveBeenCalled();
});
