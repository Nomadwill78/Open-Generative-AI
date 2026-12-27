-- Sprint 4F: Versioned editorial review and owner approvals.
-- All changing content is written through an authenticated owner-scoped RPC.
alter table public.nomad_campaign_assets
 add column version_no integer not null default 1
  check(version_no between 1 and 1000);
alter table public.nomad_campaign_assets
 add constraint nomad_campaign_asset_id_owner unique(id,user_id);

create table public.nomad_asset_versions(
 asset_id uuid not null,
 user_id uuid not null,
 version_no integer not null check(version_no between 1 and 1000),
 body text not null check(char_length(btrim(body)) between 12 and 3000),
 status text not null check(status in ('draft','review','approved')),
 action text not null check(action in ('created','save','submit','approve','request_changes','reopen')),
 note text not null default '' check(char_length(note)<=1200),
 created_at timestamptz not null default clock_timestamp(),
 primary key(asset_id,version_no),
 constraint nomad_version_owner_fk foreign key(asset_id,user_id)
  references public.nomad_campaign_assets(id,user_id) on delete cascade
);
create index nomad_asset_version_owner_recent
 on public.nomad_asset_versions(user_id,created_at desc);
alter table public.nomad_asset_versions enable row level security;
revoke all on public.nomad_asset_versions from public,anon,authenticated;
grant select on public.nomad_asset_versions to authenticated;
create policy nomad_versions_owner_read on public.nomad_asset_versions
 for select to authenticated using((select auth.uid())=user_id);

create table public.nomad_asset_review_notes(
 id uuid primary key default gen_random_uuid(),
 asset_id uuid not null,
 user_id uuid not null,
 version_no integer not null,
 kind text not null check(kind in ('comment','submitted','approved','changes_requested','reopened')),
 note text not null check(char_length(btrim(note)) between 1 and 1200),
 created_at timestamptz not null default clock_timestamp(),
 constraint nomad_review_version_fk foreign key(asset_id,version_no)
  references public.nomad_asset_versions(asset_id,version_no) on delete cascade,
 constraint nomad_review_asset_owner foreign key(asset_id,user_id)
  references public.nomad_campaign_assets(id,user_id) on delete cascade
);
create index nomad_asset_review_owner_idx on public.nomad_asset_review_notes(user_id,asset_id,created_at desc);
alter table public.nomad_asset_review_notes enable row level security;
revoke all on public.nomad_asset_review_notes from public,anon,authenticated;
grant select on public.nomad_asset_review_notes to authenticated;
create policy nomad_review_owner_read on public.nomad_asset_review_notes
 for select to authenticated using((select auth.uid())=user_id);

-- Definer trigger records the initial unedited draft for every seed insertion.
create or replace function public.nomad_asset_first_version()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.nomad_asset_versions
  (asset_id,user_id,version_no,body,status,action)
 values (new.id,new.user_id,1,new.body,new.status,'created');
 return new;
end;$$;
revoke all on function public.nomad_asset_first_version()
 from public,anon,authenticated;
create trigger nomad_asset_first_version_trigger
 after insert on public.nomad_campaign_assets
 for each row execute function public.nomad_asset_first_version();
-- Backfill existing saved drafts without changing them.
insert into public.nomad_asset_versions(asset_id,user_id,version_no,body,status,action)
select id,user_id,1,body,status,'created' from public.nomad_campaign_assets
on conflict(asset_id,version_no) do nothing;

-- No direct customer mutation of body/status. All edits/review decisions are audited.
revoke update on public.nomad_campaign_assets from authenticated;
revoke update(body,status,updated_at) on public.nomad_campaign_assets from authenticated;

create or replace function public.nomad_change_asset(
 p_campaign uuid,p_asset uuid,p_action text,p_body text,p_note text default ''
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 v_user uuid := (select auth.uid());
 v public.nomad_campaign_assets%rowtype;
 v_next text;
 v_body text;
 v_note text;
 v_kind text;
 v_version integer;
begin
 if v_user is null or p_asset is null or p_campaign is null
  or p_action is null or p_action not in
    ('save','submit','approve','request_changes','reopen','comment')
  or p_note is null or char_length(p_note)>1200
 then raise exception 'Invalid asset review command';end if;
 v_note:=pg_catalog.btrim(p_note);
 select * into strict v from public.nomad_campaign_assets
 where id=p_asset and campaign_id=p_campaign and user_id=v_user for update;
 if p_action='comment' then
  if char_length(v_note)<1 then raise exception 'Feedback note required';end if;
  insert into public.nomad_asset_review_notes(asset_id,user_id,version_no,kind,note)
   values(v.id,v_user,v.version_no,'comment',v_note);
  return jsonb_build_object('status',v.status,'version',v.version_no,'changed',false);
 end if;
 if p_body is null or char_length(pg_catalog.btrim(p_body)) not between 12 and 3000
  then raise exception 'Invalid creative asset content';end if;
 v_body:=pg_catalog.btrim(p_body);
 if p_action='save' then
   if v.status not in('draft','review') then raise exception 'Reopen approved content first';end if;
   v_next:='draft';
 elsif p_action='submit' then
   if v.status<>'draft' then raise exception 'Only draft can be submitted';end if;
   v_next:='review';
 elsif p_action='approve' then
   if v.status<>'review' or v_body<>v.body
    then raise exception 'Only unchanged reviewed copy may be approved';end if;
   v_next:='approved';
 elsif p_action='request_changes' then
   if v.status<>'review' or char_length(v_note)<2
    then raise exception 'Review feedback required';end if;
   v_next:='draft';
 elsif p_action='reopen' then
   if v.status<>'approved' or char_length(v_note)<2
    then raise exception 'Reopen reason required';end if;
   v_next:='draft';
 end if;
 if p_action in ('request_changes','reopen','approve') and v_body<>v.body
  then raise exception 'Review decision cannot simultaneously edit copy';end if;
 if v_body=v.body and v_next=v.status and v_note=''
 then return jsonb_build_object('status',v.status,'version',v.version_no,'changed',false);end if;
 if v.version_no>=1000 then raise exception 'Asset version limit exceeded';end if;
 v_version:=v.version_no+1;
 update public.nomad_campaign_assets
  set body=v_body,status=v_next,version_no=v_version
  where id=v.id and user_id=v_user;
 insert into public.nomad_asset_versions(asset_id,user_id,version_no,body,status,action,note)
  values (v.id,v_user,v_version,v_body,v_next,p_action,v_note);
 if p_action in('submit','approve','request_changes','reopen') or v_note<>'' then
  v_kind:=case p_action when 'submit' then 'submitted'
   when 'approve' then 'approved'
   when 'request_changes' then 'changes_requested'
   when 'reopen' then 'reopened' else 'comment' end;
  insert into public.nomad_asset_review_notes(asset_id,user_id,version_no,kind,note)
   values(v.id,v_user,v_version,v_kind,
    case when v_note<>'' then v_note else
     case p_action when 'submit' then 'Submitted for review'
      when 'approve' then 'Approved by owner'
      else 'Edited by owner' end end);
 end if;
 return jsonb_build_object('status',v_next,'version',v_version,'changed',true);
end;$$;
revoke all on function public.nomad_change_asset(uuid,uuid,text,text,text)
 from public,anon,authenticated;
grant execute on function public.nomad_change_asset(uuid,uuid,text,text,text)
 to authenticated;
