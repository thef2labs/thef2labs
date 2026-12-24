import { createSessionClient } from "@/lib/supabase/session";
import { revalidateTag } from "next/cache";
import { sameOrigin, privateHeaders } from "@/lib/auth-rules";
import { readEnvironment } from "@/lib/environment";
import { readJsonObject, RequestBodyError } from "@/lib/request-json";

export async function PATCH(request: Request) {
  const reply = (body: object, status: number) => Response.json(body, { status, headers: privateHeaders });
  if (!sameOrigin(request)) return reply({ error: "Request denied." }, 403);
  if (readEnvironment().mode !== "connected") return reply({ error: "No connected account." }, 409);
  try {
    const client = await createSessionClient();
    const { data, error } = await client.auth.getUser();
    if (error || !data.user) return reply({ error: "Sign in again before saving your profile." }, 401);
    const body = await readJsonObject(request, 4096);
    if (!body || typeof body.full_name !== "string" || body.full_name.trim().length > 120 || typeof body.phone !== "string" || body.phone.trim().length > 32) return reply({ error: "Check your name and phone number." }, 400);
    const result = await client.from("customer_profiles").upsert({ user_id: data.user.id, full_name: body.full_name.trim(), phone: body.phone.trim() || null });
    if (!result.error) revalidateTag(`account-${data.user.id}`, { expire: 0 });
    return result.error ? reply({ error: "Your profile could not be saved. Please retry." }, 503) : reply({ ok: true }, 200);
  } catch (error) { return reply({ error: error instanceof RequestBodyError ? error.message : "Your profile could not be saved. Please retry." }, error instanceof RequestBodyError ? error.status : 503); }
}
