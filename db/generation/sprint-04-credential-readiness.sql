-- Isolated dev project only: metadata-only credential presence check.
-- No key values, encrypted material, or provider requests are stored.
create table if not exists nomad_ops.supplier_credential_checks (
  singleton boolean primary key default true check(singleton),
  gemini_configured boolean not null default false,
  fal_configured boolean not null default false,
  checked_at timestamptz not null default now()
);
alter table nomad_ops.supplier_credential_checks enable row level security;
revoke all on nomad_ops.supplier_credential_checks from public,anon,authenticated;
grant select,insert,update on nomad_ops.supplier_credential_checks to service_role;
create or replace function public.nomad_record_supplier_credentials(p_gemini boolean,p_fal boolean)
returns void language plpgsql security invoker set search_path='' as $$
begin
 if p_gemini is null or p_fal is null then raise exception 'Invalid credential status'; end if;
 insert into nomad_ops.supplier_credential_checks(singleton,gemini_configured,fal_configured,checked_at)
 values(true,p_gemini,p_fal,clock_timestamp())
 on conflict(singleton) do update
 set gemini_configured=excluded.gemini_configured,
     fal_configured=excluded.fal_configured,checked_at=excluded.checked_at;
end;$$;
revoke all on function public.nomad_record_supplier_credentials(boolean,boolean) from public,anon,authenticated;
grant execute on function public.nomad_record_supplier_credentials(boolean,boolean) to service_role;
