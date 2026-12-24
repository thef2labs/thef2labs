create function public.claim_checkout_status(order_ref uuid) returns boolean language plpgsql security definer set search_path='' as $$
begin
  update public.orders set last_checked_at=now() where id=order_ref and payment_state in('pending','authorized','expired')
    and provider_state in('creating','ready','uncertain') and (last_checked_at is null or last_checked_at<now()-interval '15 seconds');
  return found;
end; $$;
revoke all on function public.claim_checkout_status(uuid) from public,anon,authenticated;
grant execute on function public.claim_checkout_status(uuid) to service_role;
