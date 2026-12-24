import { createSessionClient } from "@/lib/supabase/session";
import { revalidateTag } from "next/cache";
import { validateAddress } from "@/lib/account-rules";
import { privateHeaders, sameOrigin } from "@/lib/auth-rules";
import { readEnvironment } from "@/lib/environment";
import { readJsonObject, RequestBodyError } from "@/lib/request-json";

const reply = (body: object, status = 200) => Response.json(body, { status, headers: privateHeaders });
async function session() {
  if (readEnvironment().mode !== "connected") return null;
  const client = await createSessionClient();
  const { data, error } = await client.auth.getUser();
  return !error && data.user ? { client, user: data.user } : null;
}
export async function GET() {
  const auth = await session(); if (!auth) return reply({ error: "Sign in to view saved addresses." }, 401);
  const result = await auth.client.from("saved_delivery_details").select("id,label,recipient_name,phone,address_line_1,address_line_2,city,region,postal_code,country_code").eq("user_id", auth.user.id).order("created_at", { ascending: false }).limit(50);
  return result.error ? reply({ error: "Addresses could not be loaded." }, 503) : reply({ addresses: result.data });
}
async function mutate(request: Request) {
  if (!sameOrigin(request)) return reply({ error: "Request denied." }, 403);
  const auth = await session(); if (!auth) return reply({ error: "Sign in again before saving an address." }, 401);
  let body;
  try { body = await readJsonObject(request, 4096); }
  catch (error) { return reply({ error: error instanceof RequestBodyError ? error.message : "Invalid address request." }, error instanceof RequestBodyError ? error.status : 400); }
  const id = typeof body.id === "string" ? body.id : "";
  if (request.method !== "POST" && !/^[0-9a-f-]{36}$/i.test(id)) return reply({ error: "Invalid address reference." }, 400);
  if (request.method === "DELETE") {
    const result = await auth.client.from("saved_delivery_details").delete().eq("id", id).eq("user_id", auth.user.id).select("id");
    if (!result.error && result.data.length) revalidateTag(`account-${auth.user.id}`, { expire: 0 });
    return result.error ? reply({ error: "Address could not be removed." }, 503) : result.data.length ? reply({ ok: true }) : reply({ error: "Address not found." }, 404);
  }
  let address;
  try { address = validateAddress(body); } catch (error) { return reply({ error: (error as Error).message }, 400); }
  const result = request.method === "POST" ? await auth.client.from("saved_delivery_details").insert({ ...address, user_id: auth.user.id }).select("id").single() : await auth.client.from("saved_delivery_details").update(address).eq("id", id).eq("user_id", auth.user.id).select("id").maybeSingle();
  if (!result.error && result.data) revalidateTag(`account-${auth.user.id}`, { expire: 0 });
  return result.error ? reply({ error: "Address could not be saved. Please retry." }, 503) : result.data ? reply({ ok: true }) : reply({ error: "Address not found." }, 404);
}
export const POST = mutate;
export const PATCH = mutate;
export const DELETE = mutate;
