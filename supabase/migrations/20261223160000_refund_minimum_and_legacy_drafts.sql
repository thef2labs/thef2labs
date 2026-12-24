-- Provider minimum and remaining-balance guards; legacy draft entry shares validation.
create or replace function public.admin_request_refund(request_id uuid,order_ref uuid,amount integer,reason text,confirmed boolean) returns jsonb
language plpgsql security definer set search_path='' as $$
declare o public.orders%rowtype;committed bigint;input jsonb;previous jsonb;result jsonb;
begin
  perform private.require_admin(array['owner'],true);
  input:=jsonb_build_object('order',order_ref,'amount',amount,'reason',reason,'confirmed',confirmed);
  previous:=private.admin_replay(request_id,'refund.request',input);if previous is not null then return previous;end if;
  select * into o from public.orders where id=order_ref for update;
  if not found then raise exception 'Order not found' using errcode='P0002';end if;
  if o.payment_mode<>'test' or o.payment_state not in('paid','payment_received_review') or o.provider_payment_id is null or o.paid_at is null
    or confirmed is distinct from true or amount is null or amount<100 or coalesce(length(btrim(reason)),0) not between 3 and 500 then raise exception 'A captured test payment, confirmation, amount and refund reason are required' using errcode='23514';end if;
  select coalesce(sum(amount_paise),0) into committed from public.refund_intents where order_id=o.id and state<>'failed';
  if committed+amount>o.total_paise or o.total_paise-committed-amount between 1 and 99 then raise exception 'Refund exceeds the uncommitted captured balance' using errcode='23514';end if;
  insert into public.refund_intents(id,order_id,actor_id,amount_paise,reason,receipt) values(request_id,o.id,auth.uid(),amount,btrim(reason),'f2r_'||replace(request_id::text,'-',''));
  perform private.admin_audit('refund.requested',o.id,request_id,jsonb_build_object('amountPaise',amount,'intentId',request_id));
  result:=jsonb_build_object('id',request_id,'state','requested');return private.admin_finish(request_id,'refund.request',input,result);
end; $$;

create or replace function public.create_catalog_draft(draft_id uuid,product_name text,product_slug text,category_slug text,price_paise integer)
returns void language plpgsql security definer set search_path='' as $$
declare category_id uuid;
begin
  perform private.require_admin(array['owner','manager']);
  if category_slug is null or category_slug not in('gaming','home','lifestyle','workspace') then raise exception 'Invalid collection' using errcode='23514';end if;
  perform pg_advisory_xact_lock(2622122502);
  insert into public.collections(slug,name) values(category_slug,initcap(category_slug)) on conflict(slug) do nothing;
  select id into category_id from public.collections where slug=category_slug;
  perform public.admin_save_product(draft_id,draft_id,0,jsonb_build_object('name',product_name,'slug',product_slug,'collectionId',category_id,'summary','','description','','pricePaise',price_paise,'compareAtPaise',null,'personalizationLimit',null,'surchargePaise',0,'details','{}'::jsonb,'variants','[]'::jsonb,'assetIds','[]'::jsonb));
end; $$;
