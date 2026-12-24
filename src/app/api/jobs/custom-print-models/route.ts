import { timingSafeEqual } from "node:crypto";
import { cleanupPrintModels } from "@/lib/print-model-server";
import { privateHeaders } from "@/lib/auth-rules";
import { readEnvironment } from "@/lib/environment";
async function run(request: Request) {
  const expected = process.env.CRON_SECRET, supplied = request.headers.get("authorization");
  const reply = (body: object, status = 200) => Response.json(body, { status, headers: privateHeaders });
  if (!expected || !supplied || Buffer.byteLength(supplied) !== Buffer.byteLength(`Bearer ${expected}`) || !timingSafeEqual(Buffer.from(supplied), Buffer.from(`Bearer ${expected}`))) return reply({ error: "Request denied." }, 403);
  if (readEnvironment().mode !== "connected") return reply({ error: "Connected file maintenance is unavailable." }, 409);
  try { return reply({ removed: await cleanupPrintModels() }); }
  catch { return reply({ error: "File maintenance is temporarily unavailable." }, 503); }
}
export const POST = run;
export const GET = run;
