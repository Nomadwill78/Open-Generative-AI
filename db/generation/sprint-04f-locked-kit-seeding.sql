-- Sprint 4F hardening: protect approvals from forged direct owner inserts.
-- Existing customer kit seeding is now a strictly validated definer RPC.
-- It already enforces auth.uid() against owned campaign and fixed eight slot types.
revoke insert on public.nomad_campaign_assets from authenticated;
create or replace function public.nomad_create_campaign_kit(
 p_campaign uuid,p_assets jsonb
) returns integer language plpgsql security definer set search_path='' as $$
declare
 v_user uuid := (select auth.uid());
 v_brief public.nomad_campaign_briefs%rowtype;
 v_brand_updated_at timestamptz := null;
 v_design_updated_at timestamptz := null;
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
 if v_brief.brand_id is not null then
  select b.updated_at into v_brand_updated_at from public.nomad_brand_profiles b
   where b.id=v_brief.brand_id and b.user_id=v_user;
  if not found then raise exception 'Associated brand unavailable';end if;
  select d.updated_at into v_design_updated_at from public.nomad_brand_design_kits d
   where d.brand_id=v_brief.brand_id and d.user_id=v_user;
 end if;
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
   (campaign_id,user_id,asset_key,kind,title,body,channel,day_offset,source_brief_updated_at,source_brand_updated_at,source_design_updated_at)
  values (p_campaign,v_user,v_key,v_kind,v_title,v_body,v_channel,v_day,v_brief.updated_at,v_brand_updated_at,v_design_updated_at)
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

