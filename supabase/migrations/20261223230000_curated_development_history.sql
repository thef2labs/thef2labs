-- Preserve immutable evidence. Only confirmed development actors are compacted;
-- real staff activity remains unfiltered, and Owners can request the full log.
create table private.development_test_actors (
  user_id uuid primary key,
  registered_at timestamptz not null default now()
);
revoke all on private.development_test_actors from public,anon,authenticated,service_role;
-- Reviewed historical acceptance-test identities: created and deleted through
-- the staff test harness, with no surviving Auth identity. Active staff excluded.
insert into private.development_test_actors(user_id)
select distinct d.target_id from public.staff_audit_events d
join public.staff_audit_events i on i.target_id=d.target_id and i.action='staff.insert'
where d.action='staff.delete' and not exists(select 1 from auth.users u where u.id=d.target_id);

create table private.development_archived_orders (
  order_id uuid primary key references public.orders(id) on delete restrict,
  scenario jsonb not null,
  archived_at timestamptz not null default now()
);
revoke all on private.development_archived_orders from public,anon,authenticated,service_role;

create function public.admin_activity(page_no integer default 1,include_test_repeats boolean default false)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_result jsonb;
begin
  perform private.require_admin(array['owner']);
  if page_no is null or page_no not between 1 and 10000 or include_test_repeats is null then
    raise exception 'Check activity filters' using errcode='23514';
  end if;
  with classified as (
    select a.*,exists(select 1 from private.development_test_actors t
      where t.user_id=a.actor_user_id or t.user_id=a.subject_user_id)
      or (a.actor_user_id is null and exists(select 1 from public.orders o join auth.users u on u.id=o.user_id
        where o.id=a.target_id and u.email like '%@f2labs.invalid')) as test_sample
    from public.staff_audit_events a
  ), ranked as (
    select a.*,row_number() over(partition by action,role_before,role_after,status_before,status_after,
      details->>'previous',details->>'next',details->>'kind',details->>'state',details->>'status',details->>'role',
      case when test_sample then null else id end order by created_at,id) as scenario_no
    from classified a
  ), visible as (
    select * from ranked where not test_sample or include_test_repeats or scenario_no=1
  ), page as (
    select * from visible order by created_at desc,id desc limit 20 offset (page_no-1)*20
  )
  select jsonb_build_object('page',page_no,'total',(select count(*) from visible),
    'archivedCount',(select count(*) from ranked where test_sample and scenario_no>1),
    'items',coalesce(jsonb_agg(jsonb_build_object('id',id,'action',action,'targetId',target_id,
      'actorUserId',actor_user_id,'correlationId',correlation_id,'createdAt',created_at,'testSample',test_sample,
      'context',concat_ws(' · ',case when role_before is not null or role_after is not null then
          concat_ws(' → ',role_before,role_after) end,
        case when status_before is not null or status_after is not null then concat_ws(' → ',status_before,status_after) end,
        case when details ? 'next' then concat_ws(' → ',details->>'previous',details->>'next') end,
        details->>'kind',details->>'state',details->>'status',details->>'role')) order by created_at desc,id desc),'[]'::jsonb))
    into v_result from page;
  return v_result;
end; $$;
revoke all on function public.admin_activity(integer,boolean) from public,anon,authenticated,service_role;
grant execute on function public.admin_activity(integer,boolean) to authenticated;

-- Archived expired examples resurface automatically if payment state changes.
create or replace function public.admin_orders(page_no integer default 1,query_text text default '',payment_filter text default '',fulfillment_filter text default '',event_filter text default '',period_start timestamptz default null,period_end timestamptz default null)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare r text;result jsonb;
begin
  r:=private.require_admin(array['owner','manager','support']);
  if page_no not between 1 and 10000 or length(query_text)>160 or payment_filter not in('','pending','authorized','paid','failed','expired','payment_received_review','attention')
    or fulfillment_filter not in('','unfulfilled','processing','packed','shipped','delivered','cancelled','needs_fulfillment','resolution','refund_review') or event_filter not in('','captures','refunds','net')
    or event_filter<>'' and (period_start is null or period_end is null or period_end<=period_start or period_end-period_start>interval '367 days') then raise exception 'Check order filters' using errcode='23514';end if;
  if r='support' and (event_filter<>'' or fulfillment_filter='refund_review') then raise exception 'Financial reporting permission required' using errcode='42501';end if;
  with filtered as(
    select o.*,coalesce(op.state,'unfulfilled') as operational_state,coalesce(op.cancellation_state,'none') as cancellation,
      case when r='support' then left(o.delivery_snapshot->>'recipient_name',1)||'…' else o.delivery_snapshot->>'recipient_name' end as customer
    from public.orders o left join public.order_operations op on op.order_id=o.id join auth.users u on u.id=o.user_id
    where (o.payment_state<>'expired' or not exists(select 1 from private.development_archived_orders a where a.order_id=o.id)) and (query_text='' or o.reference ilike '%'||query_text||'%' or o.delivery_snapshot->>'recipient_name' ilike '%'||query_text||'%' or u.email ilike '%'||query_text||'%')
      and (payment_filter='' or o.payment_state=payment_filter or payment_filter='attention' and (o.payment_state='payment_received_review' or o.provider_state='uncertain' and o.payment_state in('pending','authorized')))
      and (fulfillment_filter='' or coalesce(op.state,'unfulfilled')=fulfillment_filter
        or fulfillment_filter='needs_fulfillment' and o.payment_state='paid' and coalesce(op.state,'unfulfilled') in('unfulfilled','processing','packed') and coalesce(op.cancellation_state,'none')<>'accepted'
        or fulfillment_filter='refund_review' and exists(select 1 from public.refund_intents where order_id=o.id and state in('uncertain','review'))
        or fulfillment_filter='resolution' and exists(select 1 from public.order_resolution_requests where order_id=o.id and state='requested'))
      and (event_filter='' or event_filter in('captures','net') and o.paid_at>=period_start and o.paid_at<period_end
        or event_filter in('refunds','net') and exists(select 1 from public.refund_intents where order_id=o.id and state='processed' and processed_at>=period_start and processed_at<period_end))
  ), page as(select * from filtered order by created_at desc,id limit 20 offset (page_no-1)*20)
  select jsonb_build_object('total',(select count(*) from filtered),'page',page_no,'items',coalesce(jsonb_agg(jsonb_build_object('id',id,'reference',reference,'customer',customer,'paymentState',payment_state,'fulfillmentState',operational_state,'cancellationState',cancellation,'totalPaise',total_paise,'createdAt',created_at) order by created_at desc,id),'[]')) into result from page;
  return result;
end; $$;


