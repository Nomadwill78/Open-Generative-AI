-- Sprint 4C: private campaign briefs for guided creative planning.
-- Development sandbox only: srybidmpvzgddjvcxugz.
-- Does not call AI providers, access secrets, alter wallets or activate billing.
create table public.nomad_campaign_briefs (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 project_id uuid,
 template_id text not null check (template_id in ('small-business','nonprofit','music-release')),
 title text not null check (char_length(btrim(title)) between 3 and 140),
 audience text not null check (char_length(btrim(audience)) between 8 and 1000),
 objective text not null check (char_length(btrim(objective)) between 8 and 1000),
 key_message text not null check (char_length(btrim(key_message)) between 8 and 1400),
 call_to_action text not null check (char_length(btrim(call_to_action)) between 3 and 350),
 channels text[] not null default array[]::text[],
 tone text not null check(tone in ('professional','warm','bold','inspiring')),
 status text not null default 'draft' check(status in ('draft','review','ready','archived')),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 constraint nomad_campaign_channels_valid check (
  channels <@ array['instagram','facebook','linkedin','tiktok','email','website']::text[]
  and array_length(channels,1) between 1 and 6
 ),
 constraint nomad_campaign_project_owner foreign key(project_id,user_id)
  references public.nomad_projects(id,user_id) on delete set null(project_id)
);
create index nomad_campaign_owner_recent on public.nomad_campaign_briefs(user_id,created_at desc);
alter table public.nomad_campaign_briefs enable row level security;
revoke all on public.nomad_campaign_briefs from public,anon,authenticated;
grant select,insert,update on public.nomad_campaign_briefs to authenticated;
create policy nomad_campaign_select on public.nomad_campaign_briefs for select to authenticated
 using ((select auth.uid())=user_id);
create policy nomad_campaign_insert on public.nomad_campaign_briefs for insert to authenticated
 with check ((select auth.uid())=user_id);
create policy nomad_campaign_update on public.nomad_campaign_briefs for update to authenticated
 using ((select auth.uid())=user_id)
 with check ((select auth.uid())=user_id);
-- Never grant user_id or project_id modification to an ordinary customer.
revoke update on public.nomad_campaign_briefs from authenticated;
grant update(title,audience,objective,key_message,call_to_action,channels,tone,status,updated_at)
 on public.nomad_campaign_briefs to authenticated;
create function public.nomad_campaign_touch_updated_at()
returns trigger language plpgsql security invoker set search_path='' as $$
begin new.updated_at=now();return new;end;$$;
create trigger nomad_campaign_touched before update on public.nomad_campaign_briefs
for each row execute function public.nomad_campaign_touch_updated_at();
revoke all on function public.nomad_campaign_touch_updated_at() from public,anon,authenticated;
