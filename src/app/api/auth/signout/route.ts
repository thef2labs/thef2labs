import { createSessionClient } from "@/lib/supabase/session";
import { privateHeaders, sameOrigin } from "@/lib/auth-rules";
import { readEnvironment } from "@/lib/environment";
import { cookies } from "next/headers";

export async function POST(request: Request) {
  if (!sameOrigin(request)) return Response.json({ error: "Request denied." }, { status: 403, headers: privateHeaders });
  if (readEnvironment().mode !== "connected") return Response.json({ error: "No connected session." }, { status: 409, headers: privateHeaders });
  const client = await createSessionClient();
  const { error } = await client.auth.signOut({ scope: "local" });
  if (!error) { const jar = await cookies(); jar.delete("f2_checkout_attempt"); jar.set("f2_admin_order_search", "", { path: "/admin", maxAge: 0, httpOnly: true, sameSite: "strict" }); }
  return Response.json(error ? { error: "Sign-out failed." } : { ok: true }, { status: error ? 503 : 200, headers: privateHeaders });
}
