import { beforeEach, expect, it, vi } from "vitest";
import { emptyAnnouncement } from "@/lib/announcements";
const fake = vi.hoisted(() => ({ requireStaff: vi.fn(), rpc: vi.fn(), invalidate: vi.fn() }));
vi.mock("next/cache", () => ({ revalidateTag: fake.invalidate }));
vi.mock("@/lib/admin/operations-server", () => ({
  requireStaff: fake.requireStaff,
  adminData: ({ data, error }: { data: unknown; error: unknown }) => { if (error) throw new Error("database"); return data; },
  adminReply: (body: object, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } }),
  adminFailure: (error: Error) => Response.json({ error: error.message }, { status: "status" in error ? Number(error.status) : 403 }),
}));
import { POST } from "./route";
const request = (settings: unknown) => new Request("https://example.invalid/api/admin/announcements", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ settings, version: 1, requestId: "d0bed900-cf51-4d0f-a3c4-1ee9541ba13d" }) });
beforeEach(() => { vi.clearAllMocks(); fake.requireStaff.mockResolvedValue({ client: { rpc: fake.rpc } }); fake.rpc.mockResolvedValue({ data: { row_version: 2 }, error: null }); });
it("authorizes Owner/Manager with MFA before reading content or mutating data", async () => {
  fake.requireStaff.mockRejectedValue(new Error("denied"));
  expect((await POST(request(emptyAnnouncement))).status).toBe(403);
  expect(fake.rpc).not.toHaveBeenCalled(); expect(fake.invalidate).not.toHaveBeenCalled();
  expect(fake.requireStaff).toHaveBeenCalledWith(expect.any(Request), ["owner", "manager"]);
});
it("rejects an unsafe destination before any database save", async () => {
  expect((await POST(request({ ...emptyAnnouncement, link_path: "//evil.invalid", link_label: "Shop" }))).status).toBe(400);
  expect(fake.rpc).not.toHaveBeenCalled();
});
it("saves through the versioned database function and expires only public campaign cache", async () => {
  const response = await POST(request({ ...emptyAnnouncement, message: "Festive collection", enabled: true }));
  expect(response.status).toBe(200); expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  expect(fake.rpc).toHaveBeenCalledWith("admin_save_announcement", expect.objectContaining({ p_expected_version: 1 }));
  expect(fake.invalidate).toHaveBeenCalledExactlyOnceWith("storefront-announcement", { expire: 0 });
});
