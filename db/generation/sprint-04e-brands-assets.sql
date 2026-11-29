-- Sprint 4E: Isolated brand profiles and private creative asset library.
-- Development-only project srybidmpvzgddjvcxugz. No supplier calls or billing.
create table public.nomad_brand_profiles (
 id uuid primary key default pg_catalog.gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 name text not null check(char_length(btrim(name)) between 2 and 100),
 tagline text not null default '' check(char_length(tagline)<=180),
 primary_color text not null default '#0A0A0A' check(primary_color ~ '^#[0-9A-Fa-f]{6}$'),
 secondary_color text not null default '#FFFFFF' check(secondary_color ~ '^#[0-9A-Fa-f]{6}$'),
 accent_color text not null default '#D4AF37' check(accent_color ~ '^#[0-9A-Fa-f]{6}$'),
 typography text not null default 'Sans serif' check(char_length(btrim(typography)) between 2 and 120),
 voice text not null default 'Professional' check(char_length(btrim(voice)) between 3 and 400),
 audience text not null default '' check(char_length(audience)<=600),
 approved_message text not null default '' check(char_length(approved_message)<=700),
 avoid_phrases text not null default '' check(char_length(avoid_phrases)<=400),
 visual_rules text not null default '' check(char_length(visual_rules)<=700),
 website_url text not null default '' check(
  website_url='' or (char_length(website_url)<=240 and website_url ~ '^https://[^[:space:]]+$')
 ),
 status text not null default 'active' check(status in ('active','archived')),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(id,user_id)
);
create index nomad_brand_owner_idx on public.nomad_brand_profiles(user_id,updated_at desc);
alter table public.nomad_brand_profiles enable row level security;
revoke all on public.nomad_brand_profiles from public,anon,authenticated;
grant select,insert on public.nomad_brand_profiles to authenticated;
grant update(name,tagline,primary_color,secondary_color,accent_color,
 typography,voice,audience,approved_message,avoid_phrases,visual_rules,website_url,status)
 on public.nomad_brand_profiles to authenticated;
create policy nomad_brand_read on public.nomad_brand_profiles for select to authenticated
 using ((select auth.uid())=user_id);
create policy nomad_brand_insert on public.nomad_brand_profiles for insert to authenticated
 with check ((select auth.uid())=user_id);
create policy nomad_brand_update on public.nomad_brand_profiles for update to authenticated
 using ((select auth.uid())=user_id) with check((select auth.uid())=user_id);
create trigger nomad_brand_updated before update on public.nomad_brand_profiles
 for each row execute function public.nomad_campaign_touch_updated_at();

alter table public.nomad_campaign_briefs add column brand_id uuid;
alter table public.nomad_campaign_briefs add constraint nomad_campaign_brand_owner
 foreign key (brand_id,user_id) references public.nomad_brand_profiles(id,user_id)
 on delete set null (brand_id);
grant update(brand_id) on public.nomad_campaign_briefs to authenticated;

create table public.nomad_brand_assets (
 id uuid primary key default pg_catalog.gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 brand_id uuid not null,
 title text not null check(char_length(btrim(title)) between 3 and 140),
 kind text not null check(kind in ('logo','photo','graphic','reference','brand-guide')),
 storage_path text not null unique,
 mime_type text not null check(mime_type in (
  'image/png','image/jpeg','image/webp','application/pdf')),
 byte_size integer not null check(byte_size between 1 and 5242880),
 rights text not null check(rights in ('owned','licensed','authorized')),
 notes text not null default '' check(char_length(notes)<=600),
 tags text[] not null default array[]::text[] check(
  cardinality(tags)<=8 and
  (select every(char_length(tag) between 1 and 30) from unnest(tags) as tag)
 ),
 status text not null default 'active' check(status in ('active','archived')),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(id,user_id),
 constraint nomad_brand_asset_parent foreign key(brand_id,user_id)
  references public.nomad_brand_profiles(id,user_id) on delete cascade,
 constraint nomad_brand_asset_path check (
  storage_path = user_id::text || '/' || id::text ||
  case mime_type when 'image/png' then '.png' when 'image/jpeg' then '.jpg'
   when 'image/webp' then '.webp' when 'application/pdf' then '.pdf'
  end
 )
);
create index nomad_brand_asset_owner_idx
 on public.nomad_brand_assets(user_id,brand_id,created_at desc);
alter table public.nomad_brand_assets enable row level security;
revoke all on public.nomad_brand_assets from public,anon,authenticated;
grant select,insert on public.nomad_brand_assets to authenticated;
grant update(title,kind,notes,tags,status) on public.nomad_brand_assets to authenticated;
grant delete on public.nomad_brand_assets to authenticated;
create policy nomad_brand_asset_read on public.nomad_brand_assets for select to authenticated
 using ((select auth.uid())=user_id);
create policy nomad_brand_asset_insert on public.nomad_brand_assets for insert to authenticated
 with check((select auth.uid())=user_id);
create policy nomad_brand_asset_update on public.nomad_brand_assets for update to authenticated
 using((select auth.uid())=user_id) with check((select auth.uid())=user_id);
create policy nomad_brand_asset_delete on public.nomad_brand_assets for delete to authenticated
 using((select auth.uid())=user_id);
create trigger nomad_brand_asset_updated before update on public.nomad_brand_assets
 for each row execute function public.nomad_campaign_touch_updated_at();

-- Cap asset count per brand under a row lock, including concurrent requests.
create or replace function public.nomad_brand_asset_limit()
returns trigger language plpgsql security invoker set search_path='' as $$
begin
 perform 1 from public.nomad_brand_profiles
  where id=new.brand_id and user_id=new.user_id and status='active' for update;
 if not found then raise exception 'Active owned brand required';end if;
 if (select count(*) from public.nomad_brand_assets
    where brand_id=new.brand_id and user_id=new.user_id)>=40
  then raise exception 'Brand asset limit exceeded';end if;
 return new;
end;$$;
create trigger nomad_brand_asset_limit_trigger before insert on public.nomad_brand_assets
 for each row execute function public.nomad_brand_asset_limit();
revoke all on function public.nomad_brand_asset_limit() from public,anon,authenticated;

-- The bucket can be created via SQL per Supabase Storage documentation.
-- Never write storage.objects directly. All actual uploads/deletes use Storage API.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('nomad-brand-assets','nomad-brand-assets',false,5242880,
  array['image/png','image/jpeg','image/webp','application/pdf'])
 on conflict(id) do update set public=false,file_size_limit=5242880,
  allowed_mime_types=excluded.allowed_mime_types;
create policy nomad_brand_storage_read on storage.objects
 for select to authenticated using (
  bucket_id='nomad-brand-assets'
   and (storage.foldername(name))[1]=(select auth.uid())::text
 );
create policy nomad_brand_storage_insert on storage.objects
 for insert to authenticated with check (
  bucket_id='nomad-brand-assets'
   and (storage.foldername(name))[1]=(select auth.uid())::text
   and name ~ ('^'||(select auth.uid())::text||'/[0-9a-f-]{36}[.](png|jpg|webp|pdf)$')
 );
create policy nomad_brand_storage_delete on storage.objects
 for delete to authenticated using (
  bucket_id='nomad-brand-assets'
   and (storage.foldername(name))[1]=(select auth.uid())::text
 );

-- Never grant public bucket access, anonymous object operations or customer wallet writes.
