import { mkdir, writeFile } from 'node:fs/promises';
import { query } from './supabase-management.mjs';

// Operator-only, guarded by the development project identity in query().
// Never delete evidence, change stock or hide a paid/review/active checkout.
const candidates = `with candidates as (
  select o.id,o.created_at,jsonb_build_object('payment',o.payment_state,'provider',o.provider_state,
    'closure',o.closure_reason,'stockEvents',(select string_agg(distinct e.kind,',' order by e.kind)
      from public.inventory_stock_events e where e.order_id=o.id)) as scenario
  from public.orders o join auth.users u on u.id=o.user_id
  where u.email like '%@f2labs.invalid' and o.payment_state='expired' and o.paid_at is null
    and not exists(select 1 from public.inventory_reservations r where r.order_id=o.id and r.state<>'released')
    and not exists(select 1 from public.payment_events p where p.order_id=o.id and p.observed_state in('captured','authorized'))
    and not exists(select 1 from public.refund_intents f where f.order_id=o.id)
    and not exists(select 1 from public.order_resolution_requests q where q.order_id=o.id)
), ranked as (
  select *,row_number() over(partition by scenario order by created_at,id) as scenario_no from candidates
)`;
try {
  const plan = await query(candidates + ' select id,scenario from ranked where scenario_no>1 order by created_at,id');
  await mkdir('tmp/development-curation', { recursive: true });
  await writeFile('tmp/development-curation/order-archive-plan.json', JSON.stringify(plan, null, 2));
  if (!process.argv.includes('--apply')) {
    console.log(JSON.stringify({ mode: 'dry-run', redundantExpiredCheckouts: plan.length, scenarios: [...new Set(plan.map(p => JSON.stringify(p.scenario)))].map(s => JSON.parse(s)) }, null, 2));
  } else {
    await query(`begin;select pg_advisory_xact_lock(26222301);${candidates}
      delete from private.development_archived_orders a using ranked r where a.order_id=r.id and r.scenario_no=1;
      ${candidates}
      insert into private.development_archived_orders(order_id,scenario)
      select id,scenario from ranked where scenario_no>1 on conflict(order_id) do nothing;commit;`, { readOnly: false });
    const [counts] = await query(`select (select count(*)::int from public.orders) as sourceOrders,
      (select count(*)::int from private.development_archived_orders a join public.orders o on o.id=a.order_id where o.payment_state='expired') as archivedOrders,
      (select count(*)::int from public.staff_audit_events) as preservedAuditEvents`);
    await writeFile('tmp/development-curation/result.json', JSON.stringify({ ...counts, sourceRowsDeleted: 0, stockChanges: 0 }, null, 2));
    console.log(JSON.stringify({ ...counts, sourceRowsDeleted: 0, stockChanges: 0 }));
  }
} catch (error) { console.error(error.message); process.exitCode = 1; }
