import type { AdminActivityPage } from "@/lib/admin/operations-types";
import { Empty, Heading, Panel, Pagination, pageLink, when } from "./operations-ui";

const titles: Record<string, string> = {
  "staff.insert": "Staff added", "staff.update": "Staff access changed", "staff.delete": "Staff removed",
  "staff.invited": "Staff invited", "staff.invitation_accepted": "Invitation accepted", "staff.invitation_cancelled": "Invitation cancelled",
  "catalog.draft_saved": "Product draft saved", "catalog.archived": "Product archived", "catalog.published": "Product published",
  "catalog.media_uploaded": "Image uploaded", "catalog.media_approved": "Image approved", "inventory.adjusted": "Stock adjusted",
  "order.fulfill": "Fulfillment updated", "order.resolution": "Return or cancellation updated", "order.note": "Order note added",
  "refund.requested": "Refund requested", "refund.processed": "Refund processed", "inquiry.estimate_saved": "Print estimate saved",
};
export function ActivityLog({ data, includeTests }: { data: AdminActivityPage; includeTests: boolean }) {
  return <><Heading title="Activity log"/><Panel title="Events" action={<span className="admin-subtle">{data.total} events</span>}>
    <form className="admin-filters admin-audit-filters" method="get"><label className="op-inline-check"><input type="checkbox" name="includeTests" value="1" defaultChecked={includeTests}/>Show archived test repeats</label><button className="admin-button admin-button-secondary">Apply</button>{data.archivedCount > 0 && <small>{data.archivedCount} repeated test events archived.</small>}</form>
    {data.items.length ? <div className="admin-table-scroll" role="region" aria-label="Audit history" tabIndex={0}><table><thead><tr><th>When · IST</th><th>Action</th><th>Details</th><th>Reference</th></tr></thead><tbody>{data.items.map(event => <tr key={event.id}><td>{when(event.createdAt)}</td><td>{titles[event.action] ?? event.action.replaceAll(".", " · ")}{event.testSample && <small>Test sample</small>}</td><td className="op-wrap-cell">{event.context.replaceAll("_", " ") || "—"}</td><td><code title={event.correlationId}>{event.correlationId.slice(0, 8)}</code></td></tr>)}</tbody></table></div> : <Empty>No activity yet.</Empty>}
    <Pagination page={data.page} total={data.total} href={page => pageLink("/admin/audit", includeTests ? { includeTests: "1" } : {}, page)}/>
  </Panel></>;
}
