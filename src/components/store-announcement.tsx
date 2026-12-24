import { loadAnnouncement } from "@/lib/announcements-server";
import { Announcement } from "./announcement";
import { unstable_rethrow } from "next/navigation";
import { connection } from "next/server";
export async function StoreAnnouncement() {
  // Campaign schedules belong to the request, never to build-time prerendering.
  // This component streams independently of navigation and page content.
  await connection();
  let initial = null;
  try { initial = await loadAnnouncement(); } catch (error) { unstable_rethrow(error); /* Campaign availability must not block the storefront. */ }
  return <Announcement initial={initial}/>;
}
