import type { Database } from "@/lib/supabase/database.types";
import { ConnectedAdminActions } from "./connected-actions";
import { CustomPrintInquiry, type InquiryModel, type InquiryEstimate } from "./custom-print-inquiry";

export type ConnectedInquiry = Omit<Database["public"]["Tables"]["inquiries"]["Row"], "submission_key"> & { model?: InquiryModel | null; estimate?: InquiryEstimate | null };
const kinds: Record<string, string> = { contact: "Contact", custom_print: "Custom print", bulk_order: "Bulk order" };
const timestamp = (value: string) => new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" }).format(new Date(value));

export function ConnectedInquiries({ inquiries, canEstimate = false }: { inquiries: ConnectedInquiry[]; canEstimate?: boolean }) {
  return <div className="admin-connected-inquiries">{inquiries.map(inquiry => <details className="admin-panel" key={inquiry.id}>
    <summary><span><strong>{inquiry.subject}</strong><small>{inquiry.name} · {kinds[inquiry.inquiry_type] ?? "Inquiry"} · {timestamp(inquiry.created_at)} IST</small></span><span className={`admin-badge admin-badge-${inquiry.status}`}>{inquiry.status.replaceAll("_", " ")}</span></summary>
    <div className="admin-connected-inquiry-body"><h2>Customer brief</h2><p className="admin-connected-brief">{inquiry.message}</p>
      <dl className="admin-connected-inquiry-details"><div><dt>Email</dt><dd>{inquiry.email}</dd></div>{inquiry.phone && <div><dt>Phone</dt><dd>{inquiry.phone}</dd></div>}{inquiry.organization && <div><dt>Organization</dt><dd>{inquiry.organization}</dd></div>}{inquiry.use_case && <div><dt>Use case</dt><dd>{inquiry.use_case}</dd></div>}{inquiry.quantity !== null && <div><dt>Requested quantity</dt><dd>{inquiry.quantity}</dd></div>}{inquiry.requested_date && <div><dt>Requested date</dt><dd>{inquiry.requested_date} (subject to confirmation)</dd></div>}</dl>
      {inquiry.inquiry_type === "custom_print" && <CustomPrintInquiry key={inquiry.id} inquiryId={inquiry.id} model={inquiry.model ?? null} estimate={inquiry.estimate ?? null} canManage={canEstimate}/>}
      <ConnectedAdminActions key={`${inquiry.id}:${inquiry.row_version}`} kind="inquiry" inquiry={{ id: inquiry.id, status: inquiry.status, row_version: inquiry.row_version }}/>
    </div>
  </details>)}</div>;
}
