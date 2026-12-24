import { PhotoPanel } from "@/components/editorial";
import { BulkContent } from "@/components/bulk-content";
import { Suspense } from "react";
export const metadata = { title: "Bulk and corporate gifting" };
export default function Page() { return <main><PhotoPanel hero title="Made for many. Personal to each." text="Thoughtful pieces for teams, spaces, and shared occasions. Let’s explore a project with your people in mind." kicker="F2 Labs / Bulk orders" href="#inquiry" action="Talk to us"/><Suspense fallback={<p className="wrap section">Loading inquiry form…</p>}><BulkContent/></Suspense></main>; }
