import { OperationError, object, text, uuid } from "./admin/operations-rules";

export type AnnouncementSettings = {
  message: string; link_label: string; link_path: string; placement: "bar" | "popup";
  enabled: boolean; starts_at: string | null; ends_at: string | null;
  image_id: string | null; image_alt: string;
};
export type AnnouncementRecord = AnnouncementSettings & { id: string; row_version: number };
export type PublicAnnouncement = Omit<AnnouncementRecord, "enabled" | "starts_at" | "image_id"> & { image_url: string | null };
export const emptyAnnouncement: AnnouncementSettings = { message: "", link_label: "", link_path: "", placement: "bar", enabled: false, starts_at: null, ends_at: null, image_id: null, image_alt: "" };
export function announcementPath(value: string) {
  return /^(?:\/|\/(?:collections(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)?|products\/[a-z0-9]+(?:-[a-z0-9]+)*|contact|bulk-order|about|blog(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)?))$/.test(value);
}
function instant(value: unknown) {
  if (value === null || value === "") return null;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/.test(value) || !Number.isFinite(Date.parse(value))) throw new OperationError("Choose a valid start and end time.");
  return new Date(value).toISOString();
}
export function parseAnnouncement(value: unknown): AnnouncementSettings {
  const v = object(value);
  if (typeof v.link_path === "string" && /[\\\x00-\x20\x7f]/.test(v.link_path)) throw new OperationError("Use a storefront path without spaces or control characters.");
  const message = text(v.message, 160), link_label = text(v.link_label, 40), link_path = text(v.link_path, 200), image_alt = text(v.image_alt, 160);
  if (typeof v.enabled !== "boolean" || !["bar", "popup"].includes(String(v.placement))) throw new OperationError("Choose an announcement placement and visibility.");
  if (v.enabled && !message) throw new OperationError("Enter your announcement message.");
  if (Boolean(link_label) !== Boolean(link_path) || (link_path && !announcementPath(link_path))) throw new OperationError("Use a button label and a storefront path, such as /collections.");
  const starts_at = instant(v.starts_at), ends_at = instant(v.ends_at);
  if (starts_at && ends_at && Date.parse(ends_at) <= Date.parse(starts_at)) throw new OperationError("End time must be after start time.");
  const image_id = v.image_id === null ? null : uuid(v.image_id);
  if (image_id && !image_alt) throw new OperationError("Describe the announcement image.");
  return { message, link_label, link_path, image_alt: image_id ? image_alt : "", placement: v.placement as "bar" | "popup", enabled: v.enabled, starts_at, ends_at, image_id };
}
export function announcementState(v: Pick<AnnouncementSettings, "enabled" | "starts_at" | "ends_at">, now: number): "disabled" | "scheduled" | "ended" | "active" {
  if (!v.enabled) return "disabled";
  if (v.ends_at && Date.parse(v.ends_at) <= now) return "ended";
  if (v.starts_at && Date.parse(v.starts_at) > now) return "scheduled";
  return "active";
}
// The editor always uses IST, independently of the operator's browser timezone.
export function istField(value: string | null) { return value ? new Date(Date.parse(value) + 330 * 60000).toISOString().slice(0, 16) : ""; }
export function fromIstField(value: string) { return value ? new Date(`${value}:00+05:30`).toISOString() : null; }
export function campaignKey(v: Pick<AnnouncementRecord, "id" | "row_version">) { return `f2labs.announcement.${v.id}.${v.row_version}`; }
