import Link from "next/link";
import type { ReactNode } from "react";
import { label } from "@/lib/admin/operations-rules";
export const when = (date: string) => new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" }).format(new Date(date));
export function AdminGlyph({ name }: { name: string }) {
  const paths: Record<string, ReactNode> = {
    overview: <><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></>,
    orders: <><path d="M6 6h12l2 15H4L6 6Z"/><path d="M9 8V5a3 3 0 0 1 6 0v3"/></>,
    products: <><path d="m12 3 9 5v9l-9 5-9-5V8l9-5Z"/><path d="m3 8 9 5 9-5M12 13v9M7 6l9 5"/></>,
    inventory: <><path d="M3 4h18v5H3zM5 9v12h14V9M9 13h6"/></>,
    inquiries: <><path d="M3 4h18v13H8l-5 4V4Z"/><path d="M7 9h10M7 13h6"/></>,
    collections: <><rect x="3" y="7" width="18" height="14" rx="2"/><path d="M7 7V3h10v4M8 12h8"/></>,
    audit: <><path d="M6 3h12v18H6zM9 8h6M9 12h6M9 16h3"/></>,
    staff: <><circle cx="9" cy="8" r="3"/><path d="M3 21v-3a6 6 0 0 1 12 0v3M16 5a3 3 0 0 1 0 6M18 15a6 6 0 0 1 3 6"/></>,
    announcements: <><path d="m3 10 13-6v16L3 14v-4ZM6 15l1 6h4l-2-5M20 8l2-1M20 12h3M20 16l2 1"/></>,
  };
  return <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name] ?? paths.overview}</svg>;
}
export function Badge({ value }: { value: string }) { const tone = ["paid", "processed", "published", "active", "delivered", "approved"].includes(value) ? "success" : ["failed", "cancelled", "rejected"].includes(value) ? "danger" : ["draft", "archived"].includes(value) ? "muted" : "pending"; return <span className={`op-badge op-badge-${tone}`}>{label(value)}</span>; }
export function Panel({ title, children, action, className = "" }: { title: string; children: ReactNode; action?: ReactNode; className?: string }) { return <section className={`admin-panel ${className}`}><div className="admin-panel-heading"><h2>{title}</h2>{action}</div>{children}</section>; }
export function Heading({ title, eyebrow, description, action }: { title: string; eyebrow?: string; description?: string; action?: ReactNode }) { return <div className="admin-heading"><div>{eyebrow && <p className="admin-eyebrow">{eyebrow}</p>}<h1>{title}</h1>{description && <p>{description}</p>}</div>{action && <div className="admin-heading-actions">{action}</div>}</div>; }
export function Empty({ title = "Nothing here yet.", children }: { title?: string; children: ReactNode }) { return <div className="admin-empty"><span aria-hidden="true">↗</span><h3>{title}</h3><p>{children}</p></div>; }
export function Pagination({ page, total, href }: { page: number; total: number; href: (page: number) => string }) { const pages = Math.max(1, Math.ceil(total / 20)); return <nav className="admin-pagination" aria-label="Record pages"><span>{total} records · Page {page} of {pages}</span><div>{page > 1 && <Link className="admin-button admin-button-secondary" href={href(page - 1)}>← Previous</Link>}{page < pages && <Link className="admin-button admin-button-secondary" href={href(page + 1)}>Next →</Link>}</div></nav>; }
export function pageLink(base: string, search: Record<string, string>, page: number) { const p = new URLSearchParams({ ...search, page: String(page) }); return `${base}?${p}`; }
