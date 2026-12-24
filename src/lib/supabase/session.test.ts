import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { staffSession } from "./session";

const fake = vi.hoisted(() => ({
  getUser: vi.fn(), getClaims: vi.fn(), admin: vi.fn(),
  from: vi.fn(), select: vi.fn(), eq: vi.fn(), lookup: vi.fn(), operationalRead: vi.fn(),
  io: vi.fn(), cookies: vi.fn(), initialize: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ io: fake.io }));
vi.mock("next/headers", () => ({ cookies: fake.cookies }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@supabase/ssr", () => ({ createServerClient: fake.initialize }));
vi.mock("./server", () => ({ createSupabaseAdminClient: fake.admin }));

const membership = { user_id: "verified-user", role: "owner", status: "active" };
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://development.supabase.co");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "test-publishable-key");
  fake.io.mockResolvedValue(undefined);
  fake.cookies.mockResolvedValue({ getAll: () => [], set: vi.fn() });
  fake.initialize.mockReturnValue({ auth: { getUser: fake.getUser, getClaims: fake.getClaims }, from: fake.operationalRead });
  fake.getUser.mockResolvedValue({ data: { user: { id: "verified-user", user_metadata: { role: "owner" } } }, error: null });
  fake.getClaims.mockResolvedValue({ data: { claims: { sub: "verified-user", aal: "aal2" } }, error: null });
  fake.admin.mockReturnValue({ from: fake.from });
  fake.from.mockReturnValue({ select: fake.select });
  fake.select.mockReturnValue({ eq: fake.eq });
  fake.eq.mockReturnValue({ eq: fake.eq, maybeSingle: fake.lookup });
  fake.lookup.mockResolvedValue({ data: membership, error: null });
});
afterEach(() => vi.unstubAllEnvs());

it("defers the cookie/SDK path until request-time IO has resolved", async () => {
  let release!: () => void;
  fake.io.mockImplementation(() => new Promise<void>(resolve => { release = resolve; }));
  const pending = staffSession();
  expect(fake.cookies).not.toHaveBeenCalled();
  expect(fake.initialize).not.toHaveBeenCalled();
  release(); await pending;
  expect(fake.cookies).toHaveBeenCalledOnce();
  expect(fake.initialize).toHaveBeenCalledOnce();
});

it("does not inspect membership for an absent or rejected provider identity", async () => {
  fake.getUser.mockResolvedValue({ data: { user: null }, error: { message: "invalid session" } });
  expect(await staffSession()).toMatchObject({ user: null, eligible: false, mfa: false, staff: null });
  expect(fake.admin).not.toHaveBeenCalled();
});

it("denies a customer even with owner metadata and a verified authenticator", async () => {
  fake.lookup.mockResolvedValue({ data: null, error: null });
  expect(await staffSession()).toMatchObject({ eligible: false, mfa: false, staff: null });
  expect(fake.getClaims).not.toHaveBeenCalled();
  expect(fake.operationalRead).not.toHaveBeenCalled();
});

it("uses only the verified user's active membership for the pre-MFA eligibility lookup", async () => {
  fake.getClaims.mockResolvedValue({ data: { claims: { sub: "verified-user", aal: "aal1" } }, error: null });
  expect(await staffSession()).toMatchObject({ eligible: true, mfa: false, staff: null });
  expect(fake.from).toHaveBeenCalledExactlyOnceWith("staff_memberships");
  expect(fake.select).toHaveBeenCalledExactlyOnceWith("user_id,role,status");
  expect(fake.eq.mock.calls).toEqual([["user_id", "verified-user"], ["status", "active"]]);
  expect(fake.operationalRead).not.toHaveBeenCalled();
});

it.each(["owner", "manager", "support"])("accepts active %s membership only after matching provider MFA verification", async role => {
  fake.lookup.mockResolvedValue({ data: { ...membership, role }, error: null });
  expect(await staffSession()).toMatchObject({ eligible: true, mfa: true, staff: { ...membership, role } });
});

it.each([
  { ...membership, user_id: "another-user" },
  { ...membership, status: "inactive" },
  { ...membership, role: "customer" },
])("fails closed for an invalid membership row: %j", async row => {
  fake.lookup.mockResolvedValue({ data: row, error: null });
  expect(await staffSession()).toMatchObject({ eligible: false, mfa: false, staff: null });
});

it.each([
  { data: null, error: { message: "provider error" } },
  { data: { claims: { sub: "another-user", aal: "aal2" } }, error: null },
])("does not grant staff access for rejected or mismatched MFA claims", async claims => {
  fake.getClaims.mockResolvedValue(claims);
  expect(await staffSession()).toMatchObject({ eligible: true, mfa: false, staff: null });
});

it("fails closed if membership verification is unavailable", async () => {
  fake.lookup.mockResolvedValue({ data: null, error: { message: "database unavailable" } });
  await expect(staffSession()).rejects.toThrow("Staff access could not be verified");
  expect(fake.getClaims).not.toHaveBeenCalled();
  expect(fake.operationalRead).not.toHaveBeenCalled();
});
