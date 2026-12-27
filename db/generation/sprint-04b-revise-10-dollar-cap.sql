-- November 29, 2026: Owner revised the aggregate pilot supplier ceiling
-- from USD $12 to USD $10. Sandbox project srybidmpvzgddjvcxugz only.
-- This does NOT authorize any spending, billing, paid model invocation, or deployment.
do $$
begin
 if not exists (
   select 1 from nomad_ops.supplier_pilot_budget where singleton=true
     and spending_authorized=false and generation_enabled=false
     and cash_outlay_cents+unpaid_supplier_liability_cents+reserved_supplier_cents<=1000
 ) then raise exception 'Cannot lower pilot ceiling: unexpected budget or spend state';end if;
end; $$;

alter table nomad_ops.supplier_pilot_budget
  drop constraint supplier_pilot_budget_total_cash_ceiling_cents_check;
update nomad_ops.supplier_pilot_budget
 set total_cash_ceiling_cents=1000,updated_at=clock_timestamp()
 where singleton=true and spending_authorized=false and generation_enabled=false;
alter table nomad_ops.supplier_pilot_budget
  add constraint supplier_pilot_budget_total_cash_ceiling_cents_check
   check(total_cash_ceiling_cents=1000);

alter table nomad_ops.supplier_reservations
  drop constraint supplier_reservations_max_supplier_cents_check;
alter table nomad_ops.supplier_reservations
  add constraint supplier_reservations_max_supplier_cents_check
   check(max_supplier_cents between 1 and 1000);

-- Update the service-only reservation RPC's own per-call ceiling to $10.
create or replace function public.nomad_supplier_reserve(
 p_user uuid,p_request uuid,p_tier text,p_max_cents integer
) returns jsonb language plpgsql security invoker set search_path='' as $$
declare
 b nomad_ops.supplier_pilot_budget%rowtype;
 j nomad_ops.supplier_reservations%rowtype;
 v_provider text;
 v_available integer;
begin
 if p_user is null or p_request is null or p_tier is null
   or p_max_cents is null or p_max_cents not between 1 and 1000
   then raise exception 'Invalid supplier reservation'; end if;
 v_provider:=case
   when p_tier in ('image-gemini-lite-1k','image-gemini-flash-1k',
      'image-gemini-flash-2k','image-gemini-flash-4k') then 'google'
   when p_tier in ('video-fal-h3-turbo-5s','video-fal-h3-turbo-10s') then 'fal'
   else null end;
 if v_provider is null then raise exception 'Unsupported supplier tier'; end if;
 select * into strict b from nomad_ops.supplier_pilot_budget
   where singleton=true for update;
 -- Global fail-closed authorization checks BEFORE idempotent replay.
 if not b.spending_authorized or not b.generation_enabled then
   raise exception 'Supplier spending disabled'; end if;
 select * into j from nomad_ops.supplier_reservations
   where request_key=p_request for update;
 if found then
   if j.user_id is distinct from p_user or j.tier_id is distinct from p_tier
     or j.max_supplier_cents is distinct from p_max_cents
     then raise exception 'Supplier idempotency conflict'; end if;
   return pg_catalog.jsonb_build_object('request_key',j.request_key,'status',j.status,
     'reserved_cents',j.max_supplier_cents,'actual_cents',j.actual_supplier_cents);
 end if;
 if not nomad_ops.supplier_user_verified(p_user)
   then raise exception 'Verified customer required'; end if;
 v_available:=b.total_cash_ceiling_cents-b.cash_outlay_cents
   -b.unpaid_supplier_liability_cents-b.reserved_supplier_cents;
 if p_max_cents>v_available then raise exception 'Supplier USD budget exceeded';end if;
 insert into nomad_ops.supplier_reservations
   (request_key,user_id,tier_id,provider,max_supplier_cents,status)
   values(p_request,p_user,p_tier,v_provider,p_max_cents,'reserved');
 update nomad_ops.supplier_pilot_budget
   set reserved_supplier_cents=reserved_supplier_cents+p_max_cents,
       updated_at=clock_timestamp()
   where singleton=true;
 insert into nomad_ops.supplier_reservation_events
   (request_key,kind,amount_cents) values(p_request,'reserved',p_max_cents);
 return pg_catalog.jsonb_build_object('request_key',p_request,'status','reserved',
   'reserved_cents',p_max_cents,'available_budget_cents',v_available-p_max_cents);
end; $$;



-- Existing grants remain restricted; redefining the function retains service-only privileges.
-- Alert at 75% of the new cap: $7.50 aggregate exposure.
create or replace function public.nomad_supplier_scan_alerts()
returns jsonb language plpgsql security invoker set search_path='' as $$
declare
 b nomad_ops.supplier_pilot_budget%rowtype;
 j record;
 v_total integer;
 v_new integer:=0;
begin
 select * into strict b from nomad_ops.supplier_pilot_budget
  where singleton=true;
 v_total:=b.cash_outlay_cents+b.unpaid_supplier_liability_cents
     +b.reserved_supplier_cents;
 if v_total >= 750 then
  if nomad_ops.raise_alert('supplier_budget:total','supplier_budget',
     'warning',null,v_total) then v_new:=v_new+1;end if;
 end if;
 for j in
  select request_key,user_id from nomad_ops.supplier_reservations
   where status='reserved' and created_at<clock_timestamp()-interval '45 minutes'
 loop
  if nomad_ops.raise_alert('supplier_stale:'||j.request_key,
      'supplier_stale','critical',j.user_id,1)
   then v_new:=v_new+1;end if;
 end loop;
 return pg_catalog.jsonb_build_object(
  'new_alerts',v_new,'budget_used_or_reserved_cents',v_total,
  'new_supplier_requests_allowed',b.spending_authorized and b.generation_enabled);
end; $$;
revoke all on function public.nomad_supplier_scan_alerts()
 from public,anon,authenticated;
grant execute on function public.nomad_supplier_scan_alerts() to service_role;



-- New transactions remain disabled. No supplier URLs or API credentials referenced.
