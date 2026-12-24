import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { isAdminPreview, readEnvironment } from "@/lib/environment";
import { AdminWorkspace } from "@/components/admin/workspace";
import { ConnectedAdmin } from "@/components/admin/connected-workspace";
import type { AdminSearch } from "@/lib/admin/operations-types";
import "../admin.css";
import "../operations.css";

export const metadata = { title: "Staff workspace", robots: { index: false, follow: false } };
async function Preview({ params, searchParams }: { params: Promise<{ path?: string[] }>; searchParams: Promise<AdminSearch> }) {
  await connection();
  const environment = readEnvironment();
  const { path = [] } = await params;
  const allowed = ["products", "collections", "inventory", "orders", "inquiries", "audit", "settings", "staff", "announcements"];
  if (path.length > 2 || (path[0] && !allowed.includes(path[0])) || (path.length === 2 && !["products", "orders"].includes(path[0]))) notFound();
  if (environment.mode === "connected") return <ConnectedAdmin path={path} environment={environment.application} search={await searchParams}/>;
  if (path[0] === "collections" || path[0] === "announcements") notFound();
  if (!isAdminPreview(environment)) notFound();
  return <AdminWorkspace path={path} environment={readEnvironment().application}/>;
}
export default function Page(props: { params: Promise<{ path?: string[] }>; searchParams: Promise<AdminSearch> }) {
  return <Suspense fallback={<main className="admin-loading" aria-busy="true">Opening F2 Labs workspace…</main>}><Preview {...props}/></Suspense>;
}
