-- Kill switch correction: no NEW spending while disabled, but existing
-- reserved jobs may still be reconciled against a receipt after suspension.
-- This function never contacts a provider and cannot increase liabilities
-- beyond the previously reserved envelope.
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
 -- The kill switch blocks NEW reservations. Existing jobs still need
 -- accounting and refunds if a provider callback arrives after shutdown.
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

