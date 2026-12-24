import sharp from "sharp";
import { OperationError } from "./operations-rules";
export const catalogImageLimit = 10 * 1024 * 1024;
export async function sanitizeCatalogImage(input: Uint8Array, declaredType: string) {
  if (!input.byteLength || input.byteLength > catalogImageLimit) throw new OperationError("Choose an image no larger than 10 MB.", 413);
  const allowed: Record<string, string> = { "image/jpeg": "jpeg", "image/png": "png", "image/webp": "webp" };
  if (!allowed[declaredType]) throw new OperationError("Choose a JPEG, PNG or WebP image.");
  try {
    const image = sharp(Buffer.from(input), { limitInputPixels: 24000000, failOn: "warning" });
    const metadata = await image.metadata();
    if (metadata.format !== allowed[declaredType] || !metadata.width || !metadata.height || metadata.width * metadata.height > 24000000 || (metadata.pages ?? 1) > 1) throw new Error();
    const { data, info } = await image.rotate().webp({ quality: 88 }).toBuffer({ resolveWithObject: true });
    if (data.length > catalogImageLimit) throw new Error();
    return { bytes: data, width: info.width, height: info.height };
  } catch { throw new OperationError("The image could not be decoded safely. Use a still JPEG, PNG or WebP under 24 megapixels."); }
}
