import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { readEnvironment } from "./environment";
import { createPublicCatalogClient } from "./supabase/public";
import type { PublicAnnouncement } from "./announcements";

export async function loadAnnouncement(): Promise<PublicAnnouncement | null> {
  "use cache";
  cacheLife({ stale: 0, revalidate: 30, expire: 60 });
  cacheTag("storefront-announcement");
  if (readEnvironment().mode !== "connected") return null;
  const rows = await createPublicCatalogClient().select<PublicAnnouncement>("storefront_announcement", { select: "*", limit: "1" });
  return rows[0] ?? null;
}
