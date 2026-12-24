import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { safeReturnPath } from "@/lib/auth-rules";
import type { Database } from "./database.types";
import { createSupabaseAdminClient } from "./server";
import type { Role } from "@/lib/admin/types";

export async function createSessionClient() {
  // Supabase's session handling reads time synchronously. cookies() alone may
  // resolve during partial prefetching, so defer SDK work to the real request.
  await io();
  const jar = await cookies();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("Account service is not configured.");
  return createServerClient<Database>(url, key, {
    global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) },
    cookies: {
      getAll: () => jar.getAll(),
      setAll(values) {
        try { values.forEach(({ name, value, options }) => jar.set(name, value, options)); }
        catch { /* Server Components read cookies; Proxy handles refresh writes. */ }
      },
    },
  });
}

export async function requireAccount(returnTo = "/account") {
  const client = await createSessionClient();
  const { data, error } = await client.auth.getUser();
  if (error || !data.user) redirect(`/account/login?returnTo=${encodeURIComponent(safeReturnPath(returnTo))}`);
  return { client, user: data.user };
}

export async function staffSession() {
  const client = await createSessionClient();
  const { data, error } = await client.auth.getUser();
  if (error || !data.user) return { client, user: null, staff: null, mfa: false, eligible: false };
  // RLS intentionally hides membership rows at aal1. This server-only lookup
  // checks only the verified user's own active membership before offering MFA;
  // operational reads and writes still use the user's client and aal2 policies.
  const membership = await createSupabaseAdminClient().from("staff_memberships")
    .select("user_id,role,status").eq("user_id", data.user.id).eq("status", "active").maybeSingle();
  if (membership.error) throw new Error("Staff access could not be verified. Please retry.");
  const row = membership.data;
  if (!row || row.user_id !== data.user.id || row.status !== "active" || !["owner", "manager", "support"].includes(row.role)) {
    return { client, user: data.user, staff: null, mfa: false, eligible: false };
  }
  const claims = await client.auth.getClaims();
  const mfa = !claims.error && claims.data?.claims.aal === "aal2" && claims.data.claims.sub === data.user.id;
  const staff = mfa ? { user_id: row.user_id, role: row.role as Role, status: row.status } : null;
  return { client, user: data.user, staff, mfa, eligible: true };
}
