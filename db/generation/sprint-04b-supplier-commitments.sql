-- Sprint 4B. Isolated sandbox ONLY: srybidmpvzgddjvcxugz
-- Real AI remains disabled, no customer billing, no vendor calls.
-- Conservative USD commitment ceiling: cash paid + unpaid bills + reserved exposure <= $12.
-- A real supplier may bill beyond its quote; require vendor-side prepaid/no-overdraft
-- and verified max-cost envelopes BEFORE any release gate can be opened.
alter table nomad_ops.supplier_pilot_budget
  add column if not exists reserved_supplier_cents integer not null default 0
  check (reserved_supplier_cents >= 0);
alter table nomad_ops.supplier_pilot_budget drop constraint if exists nomad_pilot_cash_cap;
alter table nomad_ops.supplier_pilot_budget
  add constraint nomad_pilot_cash_cap check (
    cash_outlay_cents + unpaid_supplier_liability_cents + reserved_supplier_cents
      <= total_cash_ceiling_cents
  );

create table nomad_ops.supplier_reservations (
 request_key uuid primary key,
 user_id uuid not null references auth.users(id) on delete restrict,
 tier_id text not null,
 provider text not null check(provider in ('google','fal')),
 max_supplier_cents integer not null check (max_supplier_cents between 1 and 1200),
 actual_supplier_cents integer check(actual_supplier_cents between 0 and 1200),
 status text not null check(status in ('reserved','settled','released')),
 created_at timestamptz not null default clock_timestamp(),
 completed_at timestamptz,
 constraint nomad_supplier_terminal check (
  (status='reserved' and actual_supplier_cents is null and completed_at is null)
  or (status in ('settled','released') and actual_supplier_cents is not null
       and completed_at is not null)
 )
);
create index supplier_reservations_user_time
 on nomad_ops.supplier_reservations(user_id,created_at desc);

create table nomad_ops.supplier_reservation_events (
 request_key uuid not null references nomad_ops.supplier_reservations(request_key),
 kind text not null check(kind in ('reserved','settled','released')),
 amount_cents integer not null check(amount_cents>=0),
 created_at timestamptz not null default clock_timestamp(),
 primary key(request_key,kind)
);

alter table nomad_ops.supplier_reservations enable row level security;
alter table nomad_ops.supplier_reservation_events enable row level security;
revoke all on nomad_ops.supplier_reservations,nomad_ops.supplier_reservation_events
 from public,anon,authenticated;
revoke all on nomad_ops.supplier_reservations,nomad_ops.supplier_reservation_events
 from service_role;
grant select,insert,update on nomad_ops.supplier_reservations to service_role;
grant select,insert on nomad_ops.supplier_reservation_events to service_role;
grant update(reserved_supplier_cents,unpaid_supplier_liability_cents,updated_at)
 on nomad_ops.supplier_pilot_budget to service_role;

-- Service-only RPCs. The gateway must first validate the signed-in customer
-- and independently quote a real vendor MAX COST before invoking reservation.
-- Request keys are unique across users and providers, blocking cross-user replay.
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
 if not exists(select 1 from auth.users
   where id=p_user and email_confirmed_at is not null
     and coalesce(is_anonymous,false)=false)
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

-- A supplier receipt must be reconciled BEFORE settling this record.
-- Committed amount becomes a payable until externally reconciled/paid.
create or replace function public.nomad_supplier_settle(
 p_user uuid,p_request uuid,p_success boolean,p_actual_cents integer
) returns jsonb language plpgsql security invoker set search_path='' as $$
declare
 b nomad_ops.supplier_pilot_budget%rowtype;
 j nomad_ops.supplier_reservations%rowtype;
 v_actual integer;
 v_final text;
begin
 if p_user is null or p_request is null or p_success is null
   or p_actual_cents is null or p_actual_cents<0
   then raise exception 'Invalid supplier settlement';end if;
 select * into strict b from nomad_ops.supplier_pilot_budget
   where singleton=true for update;
 select * into strict j from nomad_ops.supplier_reservations
   where request_key=p_request for update;
 if j.user_id is distinct from p_user
   then raise exception 'Supplier request does not belong to customer';end if;
 if j.status in ('settled','released') then
   if j.actual_supplier_cents is distinct from p_actual_cents or
     (j.status='settled') is distinct from p_success then
     raise exception 'Supplier settlement replay conflict';end if;
   return pg_catalog.jsonb_build_object('status',j.status,
     'actual_cents',j.actual_supplier_cents,'idempotent',true);
 end if;
 if not b.spending_authorized or not b.generation_enabled then
   raise exception 'Supplier spending disabled';end if;
 if p_actual_cents>j.max_supplier_cents then
   raise exception 'Supplier overage requires investigation';end if;
 -- Failed jobs can still incur provider charges. Never discard recorded supplier cost.
 if not p_success and p_actual_cents<>0
   then raise exception 'Paid failed job requires manual reconciliation';end if;
 v_actual:=p_actual_cents;
 v_final:=case when p_success then 'settled' else 'released' end;
 update nomad_ops.supplier_pilot_budget
   set reserved_supplier_cents=reserved_supplier_cents-j.max_supplier_cents,
       unpaid_supplier_liability_cents=unpaid_supplier_liability_cents+v_actual,
       updated_at=clock_timestamp()
  where singleton=true;
 update nomad_ops.supplier_reservations
   set status=v_final,actual_supplier_cents=v_actual,completed_at=clock_timestamp()
  where request_key=p_request;
 insert into nomad_ops.supplier_reservation_events(request_key,kind,amount_cents)
 values(p_request,v_final,v_actual);
 return pg_catalog.jsonb_build_object('status',v_final,
   'actual_cents',v_actual,'idempotent',false);
end; $$;

revoke all on function public.nomad_supplier_reserve(uuid,uuid,text,integer)
 from public,anon,authenticated;
revoke all on function public.nomad_supplier_settle(uuid,uuid,boolean,integer)
 from public,anon,authenticated;
grant execute on function public.nomad_supplier_reserve(uuid,uuid,text,integer)
 to service_role;
grant execute on function public.nomad_supplier_settle(uuid,uuid,boolean,integer)
 to service_role;
