-- Monitor supplier budget and abandoned reservations, sandbox only.
-- Local SQL scans, no HTTP provider or external notification charges.
alter table nomad_ops.alerts drop constraint if exists alerts_category_check;
alter table nomad_ops.alerts add constraint alerts_category_check
 check(category in ('rate_abuse','concurrency_abuse','capacity','failure_spike',
  'stale_reservations','ledger_mismatch','database_errors',
  'supplier_budget','supplier_stale'));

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
 if v_total >= 900 then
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

select cron.schedule('nomad-supplier-ops-scan','*/5 * * * *',
 'select public.nomad_supplier_scan_alerts();');
