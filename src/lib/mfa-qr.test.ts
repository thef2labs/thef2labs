import { expect, it } from "vitest";
import { getImageProps } from "next/image";
import { authenticatorQrSource } from "./mfa-qr";

const svg = '<?xml version="1.0"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="219" height="219"><rect width="219" height="219" fill="#fff"/></svg>';
it("renders the Supabase raw SVG data URI without Next's trailing-control-character crash", () => {
  const source = `data:image/svg+xml;utf-8,${svg}\n`;
  const props = { src: source, alt: "Synthetic authenticator QR", width: 220, height: 220, unoptimized: true };
  expect(() => getImageProps(props)).toThrow("cannot end with a space or control character");
  const normalized = authenticatorQrSource(source);
  expect(() => getImageProps({ ...props, src: normalized })).not.toThrow();
  expect(decodeURIComponent(normalized.split(",")[1])).toBe(svg);
  expect(normalized).not.toMatch(/[\r\n<>"# ]/);
});
it("accepts already encoded SVG without double encoding", () => {
  const source = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  expect(authenticatorQrSource(source)).toBe(source);
});
it("rejects unsupported image sources without echoing enrollment data", () => {
  expect(() => authenticatorQrSource("https://example.invalid/private-enrollment")).toThrow("Authenticator QR image is unavailable.");
});
