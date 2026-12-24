import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { staffSession } from "@/lib/supabase/session";
import { StaffMfa } from "@/components/staff-mfa";
import { ConnectedAccountNavigation } from "@/components/account-navigation";
import mfaStyles from "@/components/staff-mfa.module.css";
import { ConnectedSidebar } from "./connected-sidebar";
import { ConnectedInquiries } from "./connected-inquiries";
import { AdminAccount } from "./admin-account";
import { OperationsOverview } from "./overview";
import { OperationsProducts, OperationsProductDetail } from "./products";
import { OperationsInventory } from "./inventory";
import { OperationsOrders } from "./orders";
import { OperationsOrderDetail } from "./order-detail";
import { CollectionsEditor } from "./collections-editor";
import { Empty, Heading, Panel } from "./operations-ui";
import { adminData } from "@/lib/admin/operations-server";
import { isUuid } from "@/lib/checkout-rules";
import type { AdminSearch, AdminActivityPage } from "@/lib/admin/operations-types";
import type { StaffDirectory } from "@/lib/admin/staff-types";
import { StaffManager } from "./staff-manager";
import { ActivityLog } from "./activity-log";
import { AnnouncementsEditor } from "./announcements-editor";
import type { AnnouncementRecord } from "@/lib/announcements";
import { readEnvironment } from "@/lib/environment";

export async function ConnectedAdmin({ path, environment, search = {} }: { path: string[]; environment: string; search?: AdminSearch }) {
  let session = await staffSession();
  if (session.user && !session.eligible) {
    const invitation = await session.client.rpc("accept_staff_invitation");
    if (invitation.error) throw new Error("Staff invitation could not be checked. Please retry.");
    if (invitation.data === true) session = await staffSession();
  }
  const { client, user, staff, mfa, eligible } = session;
  if (!user) redirect(`/account/login?returnTo=${encodeURIComponent("/admin" + (path.length ? "/" + path.join("/") : ""))}`);
  if (!eligible) redirect("/account");
  if (!mfa) return <><StaffMfa/><div className={mfaStyles.navigation}><ConnectedAccountNavigation/></div></>;
  if (!staff) redirect("/account");
  const section = path[0] ?? "overview", owner = staff.role === "owner", catalog = staff.role !== "support";
  const allowed = ["overview", "orders", ...(catalog ? ["products", "collections", "inventory", "announcements"] : []), "inquiries", ...(owner ? ["staff", "audit"] : [])];
  const filters = Object.fromEntries(Object.entries(search).filter((entry): entry is [string, string] => typeof entry[1] === "string" && entry[1].length <= 1000));
  const page = /^\d{1,4}$/.test(filters.page ?? "") && Number(filters.page) > 0 ? Number(filters.page) : 1;
  const content = await (async () => {
    if (!allowed.includes(section)) return <><Heading title="This workspace is unavailable."/><p>Your role does not have permission to access this workspace.</p></>;
    if (path.length > 1 && section !== "products" && section !== "orders") notFound();
    if (path[1] && !isUuid(path[1]) && !(section === "products" && path[1] === "new")) notFound();
    if (section === "products") return path[1] ? <OperationsProductDetail client={client} id={path[1]} returnTo={filters.returnTo}/> : <OperationsProducts client={client} q={filters.q} status={filters.status} page={page}/>;
    if (section === "collections") { const result = await client.from("collections").select("id,name,slug,description,is_active,row_version").order("display_order").order("name").limit(100); return <CollectionsEditor collections={adminData(result)}/>; }
    if (section === "announcements") return <AnnouncementsEditor record={adminData<AnnouncementRecord>(await client.from("storefront_announcement_settings").select("*").single())}/>;
    if (section === "inventory") return <OperationsInventory client={client} q={filters.q} low={filters.low === "1"} page={page}/>;
    if (section === "orders") return path[1] ? <OperationsOrderDetail client={client} id={path[1]} role={staff.role} returnTo={filters.returnTo}/> : <OperationsOrders client={client} role={staff.role} userId={user.id} filters={filters}/>;
    if (section === "inquiries") {
      let query = client.from("inquiries").select("id,name,email,subject,status,row_version,message,inquiry_type,organization,phone,quantity,use_case,requested_date,created_at").order("created_at", { ascending: false }).order("id");
      if (["new", "in_progress", "responded", "closed"].includes(filters.status)) query = query.eq("status", filters.status);
      const result = await query.limit(50);
      if (result.error) throw new Error("Inquiries could not be loaded.");
      const printIds = result.data.filter(inquiry => inquiry.inquiry_type === "custom_print").map(inquiry => inquiry.id);
      const [models, estimates] = printIds.length ? await Promise.all([
        client.from("custom_print_models").select("id,inquiry_id,file_name,format,byte_size,units,dimensions,triangles").in("inquiry_id", printIds).eq("state", "attached"),
        client.from("custom_print_estimates").select("*").in("inquiry_id", printIds),
      ]) : [{ data: [], error: null }, { data: [], error: null }];
      if (models.error || estimates.error) throw new Error("Custom-print details could not be loaded.");
      const inquiries = result.data.map(inquiry => ({ ...inquiry, model: models.data?.find(model => model.inquiry_id === inquiry.id) ?? null, estimate: estimates.data?.find(estimate => estimate.inquiry_id === inquiry.id) ?? null }));
      return <><Heading title="Inquiries"/><Panel title="Inquiry queue"><form method="get" className="admin-filters"><label>Status<select name="status" defaultValue={filters.status ?? ""}><option value="">All inquiries</option><option value="new">New</option><option value="in_progress">In progress</option><option value="responded">Responded</option><option value="closed">Closed</option></select></label><button className="admin-button admin-button-secondary">Apply filter</button><Link href="/admin/inquiries" className="admin-reset-filter">Reset</Link><small>Latest 50 submissions</small></form>{result.data.length ? <ConnectedInquiries inquiries={inquiries} canEstimate={catalog}/> : <Empty>No inquiries match this view.</Empty>}</Panel></>;
    }
    if (section === "staff") return <StaffManager directory={adminData<StaffDirectory>(await client.rpc("admin_staff_directory"))} currentUserId={user.id}/>;
    if (section === "audit") {
      const includeTests=filters.includeTests === "1";
      const data=adminData<AdminActivityPage>(await client.rpc("admin_activity", { page_no:page,include_test_repeats:includeTests }));
      return <ActivityLog data={data} includeTests={includeTests}/>;
    }
    return <OperationsOverview client={client} role={staff.role} from={filters.from} to={filters.to}/>;
  })();
  return <div className="admin-app admin-connected"><a className="op-skip-link" href="#admin-content">Skip to workspace</a><ConnectedSidebar sections={allowed} current={section} account={{email:user.email ?? "Staff account",role:staff.role}} paymentMode={readEnvironment().payment}/><div className="admin-body"><header className="admin-topbar"><div><span className="op-workspace-label">Admin</span><span className="admin-environment">{environment} · {readEnvironment().payment === "live" ? "Live Mode" : readEnvironment().payment === "test" ? "Test Mode" : "Payments disabled"}</span></div><AdminAccount email={user.email ?? "Staff account"} role={staff.role}/></header><main className="admin-main" id="admin-content" tabIndex={-1}>{section !== "overview" && <nav className="admin-breadcrumbs" aria-label="Admin breadcrumbs"><Link href="/admin">Workspace</Link><span>/</span><span>{section === "announcements" ? "Offers & announcements" : section[0].toUpperCase() + section.slice(1)}</span>{path[1] && <><span>/</span><span>{path[1] === "new" ? "New product" : "Detail"}</span></>}</nav>}{content}</main></div></div>;
}
