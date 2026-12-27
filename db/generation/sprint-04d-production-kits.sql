-- Sprint 4D: Customer-owned campaign production kits. Isolated sandbox only.
-- Entire workflow is deterministic copy planning: NO AI supplier or paid generation.
-- Required for composite ownership and cascading deletes.
alter table public.nomad_campaign_briefs
 add constraint nomad_campaign_id_owner_unique unique(id,user_id);
create table public.nomad_campaign_assets (
 id uuid primary key default gen_random_uuid(),
 campaign_id uuid not null,
 user_id uuid not null references auth.users(id) on delete cascade,
 asset_key text not null check(asset_key in (
  'social-primary','social-followup','ad-copy','image-hero',
  'image-secondary','video-short','email-outreach','posting-calendar')),
 kind text not null check(kind in ('social','ad','image-prompt','video-script','email','schedule')),
 title text not null check(char_length(btrim(title)) between 3 and 160),
 body text not null check(char_length(btrim(body)) between 12 and 3000),
 channel text not null check(channel in ('instagram','facebook','linkedin','tiktok','email','website','multi')),
 day_offset integer not null default 0 check(day_offset between 0 and 30),
 status text not null default 'draft' check(status in ('draft','review','approved')),
 source_brief_updated_at timestamptz not null,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 constraint nomad_asset_campaign_owner foreign key(campaign_id,user_id)
  references public.nomad_campaign_briefs(id,user_id) on delete cascade,
 unique(campaign_id,asset_key)
);
create index nomad_campaign_assets_owner_recent
 on public.nomad_campaign_assets(user_id,campaign_id,day_offset,created_at);
alter table public.nomad_campaign_assets enable row level security;
revoke all on public.nomad_campaign_assets from public,anon,authenticated;
grant select,insert on public.nomad_campaign_assets to authenticated;
grant update(body,status,updated_at) on public.nomad_campaign_assets to authenticated;
create policy nomad_campaign_assets_read on public.nomad_campaign_assets
 for select to authenticated using((select auth.uid())=user_id);
create policy nomad_campaign_assets_insert on public.nomad_campaign_assets
 for insert to authenticated with check((select auth.uid())=user_id);
create policy nomad_campaign_assets_update on public.nomad_campaign_assets
 for update to authenticated using((select auth.uid())=user_id)
 with check((select auth.uid())=user_id);

create trigger nomad_campaign_assets_touched
 before update on public.nomad_campaign_assets
 for each row execute function public.nomad_campaign_touch_updated_at();

-- One atomic, idempotent, user-scoped seed transaction. Only fixed asset specs
-- may be seeded and never overwrite an edited draft.
create or replace function public.nomad_create_campaign_kit(
 p_campaign uuid,p_assets jsonb
) returns integer language plpgsql security invoker set search_path='' as $$
declare
 v_user uuid := (select auth.uid());
 v_brief public.nomad_campaign_briefs%rowtype;
 v_asset jsonb;
 v_count integer := 0;
 v_key text;
 v_title text;
 v_body text;
 v_kind text;
 v_channel text;
 v_day integer;
 v_inserted integer;
begin
 if v_user is null or p_campaign is null
  or p_assets is null or pg_catalog.jsonb_typeof(p_assets)<>'array'
  or pg_catalog.jsonb_array_length(p_assets)<>8 then
  raise exception 'Invalid production kit request';
 end if;
 select * into strict v_brief from public.nomad_campaign_briefs
  where id=p_campaign and user_id=v_user for update;
 for v_asset in select value from pg_catalog.jsonb_array_elements(p_assets) loop
  if pg_catalog.jsonb_typeof(v_asset)<>'object'
   or (select count(*) from pg_catalog.jsonb_object_keys(v_asset))<>6
   then raise exception 'Invalid production kit fields';end if;
  if not(v_asset ? 'key' and v_asset ? 'title' and v_asset ? 'body'
    and v_asset ? 'kind' and v_asset ? 'channel' and v_asset ? 'day')
   then raise exception 'Missing production kit fields';end if;
  v_key := v_asset->>'key';
  v_title := v_asset->>'title';
  v_body := v_asset->>'body';
  v_kind := v_asset->>'kind';
  v_channel := v_asset->>'channel';
  if v_asset->>'day' is null or v_asset->>'day' !~ '^([0-9]|[12][0-9]|30)$'
    then raise exception 'Invalid kit day';end if;
  v_day := (v_asset->>'day')::integer;
  if v_key not in ('social-primary','social-followup','ad-copy','image-hero',
    'image-secondary','video-short','email-outreach','posting-calendar')
    or v_kind not in ('social','ad','image-prompt','video-script','email','schedule')
    or v_channel not in ('instagram','facebook','linkedin','tiktok','email','website','multi')
    or pg_catalog.char_length(pg_catalog.btrim(v_title)) not between 3 and 160
    or pg_catalog.char_length(pg_catalog.btrim(v_body)) not between 12 and 3000
    then raise exception 'Invalid production kit content';end if;
  -- Prevent user-controlled misclassification of fixed slots.
  if (v_key like 'social-%' and v_kind<>'social')
   or (v_key='ad-copy' and v_kind<>'ad')
   or (v_key like 'image-%' and v_kind<>'image-prompt')
   or (v_key='video-short' and v_kind<>'video-script')
   or (v_key='email-outreach' and v_kind<>'email')
   or (v_key='posting-calendar' and v_kind<>'schedule')
   then raise exception 'Production kit slot mismatch';end if;
  insert into public.nomad_campaign_assets
   (campaign_id,user_id,asset_key,kind,title,body,channel,day_offset,source_brief_updated_at)
  values (p_campaign,v_user,v_key,v_kind,v_title,v_body,v_channel,v_day,v_brief.updated_at)
  on conflict (campaign_id,asset_key) do nothing;
  get diagnostics v_inserted=row_count;
  v_count:=v_count+v_inserted;
 end loop;
 if (select count(*) from public.nomad_campaign_assets where campaign_id=p_campaign
     and user_id=v_user)<>8 then raise exception 'Incomplete production kit';end if;
 return v_count;
end;$$;
revoke all on function public.nomad_create_campaign_kit(uuid,jsonb)
 from public,anon,authenticated;
grant execute on function public.nomad_create_campaign_kit(uuid,jsonb) to authenticated;
