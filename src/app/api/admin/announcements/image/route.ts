import { createHash } from "node:crypto";
import { requireStaff, adminData, adminFailure, adminReply } from "@/lib/admin/operations-server";
import { uuid, OperationError } from "@/lib/admin/operations-rules";
import { sanitizeCatalogImage, catalogImageLimit } from "@/lib/admin/catalog-image";
import { readRequestBytes } from "@/lib/request-json";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  try {
    const { user } = await requireStaff(request, ["owner", "manager"]);
    const contentType = request.headers.get("content-type") ?? "";
    if (!contentType.startsWith("multipart/form-data;")) throw new OperationError("Use the image upload form.", 415);
    const bytes = await readRequestBytes(request, catalogImageLimit + 20000);
    const form = await new Response(Buffer.from(bytes), { headers: { "Content-Type": contentType } }).formData();
    const file = form.get("file"), id = uuid(form.get("id"));
    if (!(file instanceof File)) throw new OperationError("Choose an image to upload.");
    const image = await sanitizeCatalogImage(new Uint8Array(await file.arrayBuffer()), file.type);
    const hash = createHash("sha256").update(image.bytes).digest("hex");
    const client = createSupabaseAdminClient(), path = `${id}.webp`;
    const existing = adminData<{ created_by: string; content_hash: string } | null>(await client.from("announcement_images").select("created_by,content_hash").eq("id", id).maybeSingle());
    if (existing && (existing.created_by !== user.id || existing.content_hash !== hash)) throw new OperationError("Upload reference already used. Choose the image again.", 409);
    if (!existing) adminData(await client.from("announcement_images").insert({ id, storage_path: path, created_by: user.id, content_hash: hash, byte_size: image.bytes.length, width: image.width, height: image.height }));
    const storage = client.storage.from("announcement-media");
    const uploaded = await storage.upload(path, image.bytes, { contentType: "image/webp", upsert: false });
    if (uploaded.error) {
      const previous = await storage.download(path);
      if (previous.error || createHash("sha256").update(Buffer.from(await previous.data.arrayBuffer())).digest("hex") !== hash) throw new OperationError("Image upload could not be completed. Retry this upload.", 503);
    }
    adminData(await client.from("announcement_images").update({ ready: true }).eq("id", id));
    return adminReply({ ok: true, id });
  } catch (error) { return adminFailure(error); }
}
