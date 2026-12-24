import { Suspense } from "react";
import { cacheLife, cacheTag } from "next/cache";
import { requireAccount } from "@/lib/supabase/session";
import { readEnvironment } from "@/lib/environment";
import { PasswordSettings } from "@/components/password-settings";
import { StaffMfa } from "@/components/staff-mfa";

export const metadata = { title: "Password & security" };
async function Content() {
  "use cache: private";
  cacheLife({ stale: 60, revalidate: 1, expire: 300 });
  if (readEnvironment().mode !== "connected") return <main className="wrap editorial section"><h1>Password & security</h1><p className="demo-panel">Password settings are available for connected accounts. This preview does not save passwords.</p></main>;
  const { client, user } = await requireAccount("/account/security");
  cacheTag(`account-${user.id}`);
  const claims = await client.auth.getClaims();
  if (claims.error) throw new Error("Your security settings could not be verified. Please sign in again.");
  const needsMfa = user.factors?.some(factor => factor.status === "verified") && claims.data?.claims.aal !== "aal2";
  return needsMfa ? <StaffMfa purpose="password"/> : <PasswordSettings userId={user.id} email={user.email ?? ""} emailEnabled={process.env.AUTH_EMAIL_ENABLED === "true"}/>;
}
export default function Page() { return <Suspense fallback={<p aria-busy="true">Opening security settings…</p>}><Content/></Suspense>; }
