import { Suspense } from "react";
import { DemoLogin } from "@/components/demo-account";
import { ConnectedLogin } from "@/components/connected-login";
import { readEnvironment } from "@/lib/environment";
import { safeReturnPath } from "@/lib/auth-rules";
import { createSessionClient } from "@/lib/supabase/session";
import { redirect } from "next/navigation";
import { io } from "next/cache";
export const metadata = { title: "Sign in" };
async function Content({ searchParams }: { searchParams: Promise<{ returnTo?: string; method?: string }> }) {
  const { returnTo, method } = await searchParams;
  if (readEnvironment().mode !== "connected") return <DemoLogin returnTo={returnTo === "/checkout" ? returnTo : "/account"}/>;
  await io();
  const initialMethod = method === "code" || method === "reset" ? method : "password";
  const client = await createSessionClient();
  const { data, error } = await client.auth.getUser();
  if (!error && data.user) redirect(initialMethod === "reset" ? "/account/security" : safeReturnPath(returnTo));
  return <ConnectedLogin key={initialMethod} initialMethod={initialMethod} returnTo={safeReturnPath(returnTo)} enabled={process.env.AUTH_EMAIL_ENABLED === "true"}/>;
}
export default function Page(props: { searchParams: Promise<{ returnTo?: string; method?: string }> }) { return <Suspense fallback={<main className="wrap section">Loading account…</main>}><Content {...props}/></Suspense>; }
