/** Supabase returns raw SVG in a data URI, including trailing newlines.
 * Encode the SVG payload so URL validation and browser parsing preserve it.
 * Never include this value in logs: the QR contains the enrollment secret.
 */
export function authenticatorQrSource(value: string) {
  const source = value.trim();
  const match = /^data:image\/svg\+xml(?:;(?:utf-8|charset=utf-8))?,([\s\S]*)$/i.exec(source);
  if (!match) throw new Error("Authenticator QR image is unavailable.");
  const payload = match[1].trim();
  const svg = payload.startsWith("<") ? payload : decodeURIComponent(payload);
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
