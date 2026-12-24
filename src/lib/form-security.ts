import "server-only";
import { createHmac } from "node:crypto";
import { isIP } from "node:net";

export function formRateKeys(request: Request, email: string) {
  const forwarded = process.env.VERCEL === "1" ? request.headers.get("x-vercel-forwarded-for")?.split(",")[0].trim() : null;
  const address = forwarded && isIP(forwarded) ? forwarded : "development-or-unverified-network";
  const digest = (value: string) => createHmac("sha256", process.env.SUPABASE_SECRET_KEY!).update(value).digest("hex");
  return { ip: digest(`ip:${address}`), email: digest(`email:${email}`) };
}
export function submissionId(value: unknown) {
  if (typeof value !== "string" || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value)) throw Error("Refresh the form before submitting.");
  return value;
}
