import { expect, it } from "vitest";
import sharp from "sharp";
import { sanitizeCatalogImage, catalogImageLimit } from "./catalog-image";
it("decodes a valid image, re-encodes WebP and strips metadata", async () => {
  const bytes = await sharp({ create: { width: 80, height: 60, channels: 3, background: "#ee6611" } }).png().withMetadata().toBuffer();
  const image = await sanitizeCatalogImage(bytes, "image/png"), metadata = await sharp(image.bytes).metadata();
  expect(image).toMatchObject({ width: 80, height: 60 }); expect(metadata.format).toBe("webp"); expect(metadata.exif).toBeUndefined(); expect(metadata.xmp).toBeUndefined();
});
it("rejects deceptive MIME, SVG and oversized input before publication", async () => {
  const png = await sharp({ create: { width: 2, height: 2, channels: 3, background: "#fff" } }).png().toBuffer();
  await expect(sanitizeCatalogImage(png, "image/jpeg")).rejects.toMatchObject({ status: 400 });
  await expect(sanitizeCatalogImage(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'), "image/svg+xml")).rejects.toMatchObject({ status: 400 });
  await expect(sanitizeCatalogImage(Buffer.alloc(catalogImageLimit + 1), "image/png")).rejects.toMatchObject({ status: 413 });
  await expect(sanitizeCatalogImage(Buffer.from("not an image"), "image/png")).rejects.toMatchObject({ status: 400 });
});
