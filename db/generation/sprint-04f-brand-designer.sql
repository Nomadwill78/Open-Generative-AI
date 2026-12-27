-- Sprint 4F. Owner-only Brand Kit Designer. Isolated Supabase sandbox only.
-- Read-only for authenticated users; saves require a strictly checked definer RPC.
alter table public.nomad_brand_assets
 add constraint nomad_brand_asset_owner_triple unique(id,brand_id,user_id);
create table public.nomad_brand_design_kits(
 brand_id uuid primary key,
 user_id uuid not null references auth.users(id) on delete cascade,
 preset text not null check(preset in ('minimal','editorial','bold')),
 layout text not null check(layout in ('square','portrait','landscape')),
 button_style text not null check(button_style in ('square','rounded','pill')),
 background_style text not null check(background_style in ('solid','soft','contrast')),
 primary_logo_id uuid,
 alternate_logo_id uuid,
 created_at timestamptz not null default clock_timestamp(),
 updated_at timestamptz not null default clock_timestamp(),
 constraint nomad_design_brand_fk foreign key(brand_id,user_id)
  references public.nomad_brand_profiles(id,user_id) on delete cascade,
 constraint nomad_design_primary_logo_fk
  foreign key(primary_logo_id,brand_id,user_id)
  references public.nomad_brand_assets(id,brand_id,user_id)
  on delete set null(primary_logo_id),
 constraint nomad_design_alternate_logo_fk
  foreign key(alternate_logo_id,brand_id,user_id)
  references public.nomad_brand_assets(id,brand_id,user_id)
  on delete set null(alternate_logo_id),
 constraint nomad_design_distinct_logos check (
  primary_logo_id is null or alternate_logo_id is null
  or primary_logo_id<>alternate_logo_id)
);
create index nomad_brand_design_user_idx on public.nomad_brand_design_kits(user_id,updated_at desc);
alter table public.nomad_brand_design_kits enable row level security;
revoke all on public.nomad_brand_design_kits from public,anon,authenticated;
grant select on public.nomad_brand_design_kits to authenticated;
create policy nomad_design_owner_read on public.nomad_brand_design_kits
 for select to authenticated using((select auth.uid())=user_id);
create trigger nomad_brand_design_updated before update on public.nomad_brand_design_kits
 for each row execute function public.nomad_campaign_touch_updated_at();

create or replace function public.nomad_save_brand_design(
 p_brand uuid,p_preset text,p_layout text,p_button text,p_background text,
 p_primary uuid,p_alternate uuid
) returns uuid language plpgsql security definer set search_path='' as $$
declare v_user uuid := (select auth.uid());
begin
 if v_user is null or p_brand is null
  or p_preset not in ('minimal','editorial','bold') or p_preset is null
  or p_layout not in ('square','portrait','landscape') or p_layout is null
  or p_button not in ('square','rounded','pill') or p_button is null
  or p_background not in ('solid','soft','contrast') or p_background is null
  or (p_primary is not null and p_primary=p_alternate)
 then raise exception 'Invalid brand design configuration';end if;
 perform 1 from public.nomad_brand_profiles
  where id=p_brand and user_id=v_user and status='active' for update;
 if not found then raise exception 'Active owner brand required';end if;
 if p_primary is not null and not exists(
  select 1 from public.nomad_brand_assets where id=p_primary
    and user_id=v_user and brand_id=p_brand and kind='logo' and status='active')
 then raise exception 'Primary logo must be active and owned';end if;
 if p_alternate is not null and not exists(
  select 1 from public.nomad_brand_assets where id=p_alternate
    and user_id=v_user and brand_id=p_brand and kind='logo' and status='active')
 then raise exception 'Alternate logo must be active and owned';end if;
 insert into public.nomad_brand_design_kits
   (brand_id,user_id,preset,layout,button_style,background_style,primary_logo_id,alternate_logo_id)
 values (p_brand,v_user,p_preset,p_layout,p_button,p_background,p_primary,p_alternate)
 on conflict(brand_id) do update
  set preset=excluded.preset,layout=excluded.layout,
    button_style=excluded.button_style,background_style=excluded.background_style,
    primary_logo_id=excluded.primary_logo_id,alternate_logo_id=excluded.alternate_logo_id;
 return p_brand;
end;$$;
revoke all on function public.nomad_save_brand_design(uuid,text,text,text,text,uuid,uuid)
 from public,anon,authenticated;
grant execute on function public.nomad_save_brand_design(uuid,text,text,text,text,uuid,uuid)
 to authenticated;
