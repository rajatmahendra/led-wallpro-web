-- LED WallPro: Server-Side Entitlements, Protected Rate Cards, Feature Guards & BOM RPCs
-- Run in Supabase SQL Editor AFTER:
--   1. 20261225_client_pdf_exports.sql
--   2. 20261228_pro_monthly_quota.sql

-- 1. Protected Enterprise Team Rate-Card Presets (no direct client SELECT policy)
create table if not exists public.wallpro_rate_cards (
  id text primary key,
  label text not null,
  margin_pct numeric(6, 2) not null check (margin_pct >= 0 and margin_pct <= 150),
  structure_per_sqft_inr numeric(12, 2) not null check (structure_per_sqft_inr >= 0),
  install_inr numeric(12, 2) not null check (install_inr >= 0),
  gst_pct numeric(5, 2) not null default 18 check (gst_pct >= 0 and gst_pct <= 28),
  sort_order integer not null default 0,
  updated_at timestamptz not null default now()
);

alter table public.wallpro_rate_cards enable row level security;
revoke all on table public.wallpro_rate_cards from anon;
revoke all on table public.wallpro_rate_cards from authenticated;

insert into public.wallpro_rate_cards (id, label, margin_pct, structure_per_sqft_inr, install_inr, gst_pct, sort_order)
values
  ('retail',  'Retail Std',      22, 650, 25000, 18, 1),
  ('govt',    'Corp / Govt',     16, 780, 35000, 18, 2),
  ('partner', 'Channel Partner', 12, 580, 20000, 18, 3),
  ('rental',  'Rental / Event',  28, 450, 30000, 18, 4)
on conflict (id) do update
set label = excluded.label,
    margin_pct = excluded.margin_pct,
    structure_per_sqft_inr = excluded.structure_per_sqft_inr,
    install_inr = excluded.install_inr,
    gst_pct = excluded.gst_pct,
    sort_order = excluded.sort_order,
    updated_at = now();

-- 2. Protected Base Pitch Hardware Rates (no direct client SELECT policy)
create table if not exists public.wallpro_pitch_rates (
  env text not null check (env in ('INDOOR', 'OUTDOOR')),
  max_pitch_mm numeric(6, 3) not null check (max_pitch_mm > 0),
  cost_per_sqft_inr numeric(12, 2) not null check (cost_per_sqft_inr >= 0),
  updated_at timestamptz not null default now(),
  primary key (env, max_pitch_mm)
);

alter table public.wallpro_pitch_rates enable row level security;
revoke all on table public.wallpro_pitch_rates from anon;
revoke all on table public.wallpro_pitch_rates from authenticated;

insert into public.wallpro_pitch_rates (env, max_pitch_mm, cost_per_sqft_inr)
values
  ('INDOOR',  1.0,  19500),
  ('INDOOR',  1.3,  13500),
  ('INDOOR',  1.6,   9800),
  ('INDOOR',  1.9,   7200),
  ('INDOOR',  2.1,   6100),
  ('INDOOR',  2.6,   4600),
  ('INDOOR',  3.1,   3900),
  ('INDOOR',  99.0,  3400),
  ('OUTDOOR', 2.6,   7400),
  ('OUTDOOR', 3.2,   6400),
  ('OUTDOOR', 4.1,   5200),
  ('OUTDOOR', 5.1,   4400),
  ('OUTDOOR', 6.8,   3600),
  ('OUTDOOR', 8.2,   3100),
  ('OUTDOOR', 99.0,  2650)
on conflict (env, max_pitch_mm) do update
set cost_per_sqft_inr = excluded.cost_per_sqft_inr,
    updated_at = now();

-- 3. Single authoritative RPC for client UI entitlements (replaces hardcoded frontend admin checks)
create or replace function public.get_my_entitlements()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_month_start timestamptz := date_trunc('month', now() at time zone 'utc') at time zone 'utc';
  v_month_end timestamptz := (date_trunc('month', now() at time zone 'utc') + interval '1 month') at time zone 'utc';
  v_plan_tier text := 'free';
  v_sub_status text := 'inactive';
  v_expires_at timestamptz := null;
  v_is_admin boolean := false;
  v_is_active boolean := false;
  v_is_enterprise boolean := false;
  v_is_unlimited boolean := false;
  v_is_pro boolean := false;
  v_used integer := 0;
  v_limit integer := 0;
  v_remaining integer := 0;
begin
  if v_uid is null then
    raise exception 'AUTH_REQUIRED: Sign in required'
      using errcode = '28000';
  end if;

  select
    lower(coalesce(p.plan_tier, 'free')),
    lower(coalesce(p.subscription_status, 'inactive')),
    p.expires_at
  into
    v_plan_tier,
    v_sub_status,
    v_expires_at
  from public.profiles p
  where p.id = v_uid;

  v_is_active := (v_sub_status = 'active' and v_expires_at is not null and v_expires_at > now());
  v_is_admin := public.is_cms_admin();
  v_is_enterprise := (v_is_active and v_plan_tier = 'enterprise');
  v_is_unlimited := (v_is_enterprise or v_is_admin or public.has_unlimited_wallpro_access(v_uid));
  v_is_pro := (v_is_unlimited or (v_is_active and v_plan_tier = 'pro'));

  select count(*)::integer
  into v_used
  from public.client_pdf_exports e
  where e.user_id = v_uid
    and e.created_at >= v_month_start
    and e.created_at < v_month_end;

  if v_is_unlimited then
    return jsonb_build_object(
      'user_id', v_uid,
      'plan_tier', case when v_is_enterprise then 'enterprise' when v_is_admin then 'admin' else v_plan_tier end,
      'subscription_status', v_sub_status,
      'expires_at', v_expires_at,
      'is_subscription_active', v_is_active,
      'is_pro', true,
      'is_paid', true,
      'is_enterprise', v_is_enterprise,
      'is_admin', v_is_admin,
      'has_full_access', true,
      'is_unlimited', true,
      'can_access_3d', true,
      'can_access_studio', true,
      'can_access_structural_3d', true,
      'can_view_pdf_archive', v_is_admin,
      'monthly_quote_limit', null,
      'monthly_quote_used', v_used,
      'monthly_quote_remaining', null,
      'quota_allowed', true,
      'period_start', v_month_start,
      'period_end', v_month_end
    );
  end if;

  if v_is_pro then
    v_limit := 20;
    v_remaining := greatest(0, v_limit - v_used);
  else
    v_limit := 0;
    v_remaining := 0;
  end if;

  return jsonb_build_object(
    'user_id', v_uid,
    'plan_tier', case when v_is_active then v_plan_tier else 'free' end,
    'subscription_status', v_sub_status,
    'expires_at', v_expires_at,
    'is_subscription_active', v_is_active,
    'is_pro', v_is_pro,
    'is_paid', v_is_pro,
    'is_enterprise', false,
    'is_admin', false,
    'has_full_access', false,
    'is_unlimited', false,
    'can_access_3d', false,
    'can_access_studio', false,
    'can_access_structural_3d', false,
    'can_view_pdf_archive', false,
    'monthly_quote_limit', v_limit,
    'monthly_quote_used', v_used,
    'monthly_quote_remaining', v_remaining,
    'quota_allowed', (v_is_pro and v_used < v_limit),
    'period_start', v_month_start,
    'period_end', v_month_end
  );
end;
$$;

revoke all on function public.get_my_entitlements() from public;
revoke all on function public.get_my_entitlements() from anon;
grant execute on function public.get_my_entitlements() to authenticated;

-- 4. Enterprise-only RPC returning team rate-card presets from protected table
create or replace function public.get_enterprise_rate_presets()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_presets jsonb;
begin
  if v_uid is null then
    raise exception 'AUTH_REQUIRED: Sign in required'
      using errcode = '28000';
  end if;

  if not public.has_unlimited_wallpro_access(v_uid) then
    raise exception 'ENTERPRISE_REQUIRED: Team rate-card presets require Enterprise or Admin access.'
      using errcode = '42501';
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', rc.id,
        'label', rc.label,
        'marginPct', rc.margin_pct,
        'structurePerSqFtInr', rc.structure_per_sqft_inr,
        'installInr', rc.install_inr,
        'gstPct', rc.gst_pct
      )
      order by rc.sort_order asc, rc.id asc
    ),
    '[]'::jsonb
  )
  into v_presets
  from public.wallpro_rate_cards rc;

  return v_presets;
end;
$$;

revoke all on function public.get_enterprise_rate_presets() from public;
revoke all on function public.get_enterprise_rate_presets() from anon;
grant execute on function public.get_enterprise_rate_presets() to authenticated;

-- 5. Server-side feature gate check RPC
create or replace function public.check_and_enforce_feature_access(p_feature text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_ent jsonb := public.get_my_entitlements();
  v_feat text := lower(trim(coalesce(p_feature, '')));
  v_full boolean := coalesce((v_ent ->> 'has_full_access')::boolean, false);
  v_admin boolean := coalesce((v_ent ->> 'is_admin')::boolean, false);
  v_pro boolean := coalesce((v_ent ->> 'is_pro')::boolean, false);
  v_allowed boolean := coalesce((v_ent ->> 'quota_allowed')::boolean, false);
begin
  if v_feat in ('view3d', 'studio', 'structural3d', 'pdf_3d', 'rate_presets', 'room_configs') then
    if not v_full then
      raise exception 'ENTERPRISE_REQUIRED: Feature "%" requires Enterprise or Admin access.', v_feat
        using errcode = '42501';
    end if;
    return jsonb_build_object('allowed', true, 'feature', v_feat, 'entitlements', v_ent);
  end if;

  if v_feat = 'pdf_archive' then
    if not v_admin then
      raise exception 'ADMIN_REQUIRED: PDF Archive requires Connect Media Solutions admin access.'
        using errcode = '42501';
    end if;
    return jsonb_build_object('allowed', true, 'feature', v_feat, 'entitlements', v_ent);
  end if;

  if v_feat in ('export_pdf', 'save_project') then
    if not v_pro then
      raise exception 'PLAN_REQUIRED: Active Pro or Enterprise plan required.'
        using errcode = '42501';
    end if;
    if not v_allowed then
      raise exception 'PRO_MONTHLY_QUOTA_EXCEEDED: Monthly Pro limit reached (20/20 quotations).'
        using errcode = 'P0001';
    end if;
    return jsonb_build_object('allowed', true, 'feature', v_feat, 'entitlements', v_ent);
  end if;

  raise exception 'UNKNOWN_FEATURE: Invalid feature key "%"', v_feat
    using errcode = '22023';
end;
$$;

revoke all on function public.check_and_enforce_feature_access(text) from public;
revoke all on function public.check_and_enforce_feature_access(text) from anon;
grant execute on function public.check_and_enforce_feature_access(text) to authenticated;

-- 6. Prevent non-Enterprise / non-Admin users from writing Studio room configs via PostgREST
create or replace function public.enforce_enterprise_room_config_access()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.has_unlimited_wallpro_access(new.user_id) then
    raise exception 'ENTERPRISE_REQUIRED: Studio Room Configs require Enterprise or Admin access.'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

do $$
begin
  if to_regclass('public.led_room_configs') is not null then
    drop trigger if exists trg_enforce_enterprise_room_config_access on public.led_room_configs;
    create trigger trg_enforce_enterprise_room_config_access
      before insert or update on public.led_room_configs
      for each row
      execute function public.enforce_enterprise_room_config_access();
  end if;
end;
$$;

-- 7. Enforce active plan & monthly 20-quote cap before inserting saved_projects
create or replace function public.enforce_saved_project_plan_and_quota()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_month_start timestamptz := date_trunc('month', now() at time zone 'utc') at time zone 'utc';
  v_month_end timestamptz := (date_trunc('month', now() at time zone 'utc') + interval '1 month') at time zone 'utc';
  v_is_pro boolean := false;
  v_used integer := 0;
begin
  if public.has_unlimited_wallpro_access(new.user_id) then
    return new;
  end if;

  select exists (
    select 1
    from public.profiles p
    where p.id = new.user_id
      and lower(coalesce(p.subscription_status, '')) = 'active'
      and p.expires_at is not null
      and p.expires_at > now()
      and lower(coalesce(p.plan_tier, '')) = 'pro'
  ) into v_is_pro;

  if not v_is_pro then
    raise exception 'PLAN_REQUIRED: Active Pro or Enterprise subscription required to save projects.'
      using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(hashtext('wallpro_quota:' || new.user_id::text));

  select count(*)::integer
  into v_used
  from public.client_pdf_exports e
  where e.user_id = new.user_id
    and e.created_at >= v_month_start
    and e.created_at < v_month_end;

  if v_used >= 20 then
    raise exception 'PRO_MONTHLY_QUOTA_EXCEEDED: Monthly Pro limit reached (20/20 quotations).'
      using errcode = 'P0001';
  end if;

  return new;
end;
$$;

do $$
begin
  if to_regclass('public.saved_projects') is not null then
    drop trigger if exists trg_enforce_saved_project_plan_and_quota on public.saved_projects;
    create trigger trg_enforce_saved_project_plan_and_quota
      before insert on public.saved_projects
      for each row
      execute function public.enforce_saved_project_plan_and_quota();
  end if;
end;
$$;
