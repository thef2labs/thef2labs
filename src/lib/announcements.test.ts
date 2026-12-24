import { expect, it } from "vitest";
import { announcementPath, announcementState, emptyAnnouncement, fromIstField, istField, parseAnnouncement } from "./announcements";
it("rejects external, script, encoded and operational campaign destinations", () => {
  for (const path of ["https://evil.invalid", "//evil.invalid", "javascript:alert(1)", "/%2f%2fevil.invalid", "/admin", "/account/login", "/collections/../admin", "/collections?next=https://evil.invalid", "/products/cat\n"]) {
    expect(announcementPath(path), path).toBe(false);
    expect(() => parseAnnouncement({ ...emptyAnnouncement, link_label: "Shop", link_path: path })).toThrow();
  }
  expect(announcementPath("/products/helmet-holder")).toBe(true);
});
it("requires a coherent message, link, image description and time window before saving", () => {
  expect(() => parseAnnouncement({ ...emptyAnnouncement, enabled: true })).toThrow("message");
  expect(() => parseAnnouncement({ ...emptyAnnouncement, link_label: "Shop" })).toThrow("label");
  expect(() => parseAnnouncement({ ...emptyAnnouncement, image_id: "6d30fb0e-f568-4c34-9044-00ff59d5afca" })).toThrow("Describe");
  expect(() => parseAnnouncement({ ...emptyAnnouncement, starts_at: "2026-12-25T00:00:00Z", ends_at: "2026-12-24T00:00:00Z" })).toThrow("after");
  expect(() => parseAnnouncement({ ...emptyAnnouncement, starts_at: "2026-12-24T00:00" })).toThrow("valid");
});
it("uses an inclusive start and exclusive end and retains explicit disabled state", () => {
  const v = { enabled: true, starts_at: "2026-12-24T00:00:00Z", ends_at: "2026-12-25T00:00:00Z" };
  expect(announcementState(v, Date.parse(v.starts_at) - 1)).toBe("scheduled");
  expect(announcementState(v, Date.parse(v.starts_at))).toBe("active");
  expect(announcementState(v, Date.parse(v.ends_at))).toBe("ended");
  expect(announcementState({ ...v, enabled: false }, Date.parse(v.starts_at))).toBe("disabled");
});
it("converts India-time schedules without depending on browser timezone", () => {
  expect(fromIstField("2026-12-25T00:30")).toBe("2026-12-24T19:00:00.000Z");
  expect(istField("2026-12-24T19:00:00.000Z")).toBe("2026-12-25T00:30");
  expect(fromIstField("")).toBeNull();
});
