-- Restricted verification: service_role cannot directly select auth.users.
-- This definer helper lives in the unexposed private schema and leaks only boolean.
create or replace function nomad_ops.supplier_user_verified(p_user uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from auth.users where id=p_user
  and email_confirmed_at is not null and coalesce(is_anonymous,false)=false);
$$;
revoke all on function nomad_ops.supplier_user_verified(uuid) from public,anon,authenticated;
grant execute on function nomad_ops.supplier_user_verified(uuid) to service_role;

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
   or p_max_cents is null or p_max_cents not between 1 and 1200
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

