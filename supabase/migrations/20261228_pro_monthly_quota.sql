-- LED WallPro: Plan Gating & Monthly Pro Quotation Quota Enforcement
-- Run in Supabase SQL Editor (Dashboard -> SQL Editor -> New query)
-- AFTER 20261225_client_pdf_exports.sql.

-- 1. Ensure `is_admin` flag exists on public.profiles
alter table public.profiles
  add column if not exists is_admin boolean not null default false;

-- 2. Keep `public.is_cms_admin()` in sync with `is_admin` boolean flag
create or replace function public.is_cms_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and (
        coalesce(p.is_admin, false) = true
        or lower(coalesce(p.role, '')) in ('admin', 'owner')
      )
  )
  or lower(coalesce(auth.jwt() ->> 'email', '')) in (
    'info@connectmediasolutions.in',
    'rajat.mahendra4u@gmail.com'
  );
$$;

-- 3. Helper: returns true if the user has unlimited Enterprise or Admin access
create or replace function public.has_unlimited_wallpro_access(p_uid uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select (
    p_uid is not null
    and exists (
      select 1
      from public.profiles p
      where p.id = p_uid
        and (
          coalesce(p.is_admin, false) = true
          or lower(coalesce(p.role, '')) in ('admin', 'owner')
          or (
            lower(coalesce(p.subscription_status, '')) = 'active'
            and p.expires_at is not null
            and p.expires_at > now()
            and lower(coalesce(p.plan_tier, '')) = 'enterprise'
          )
        )
    )
  )
  or (
    p_uid = auth.uid()
    and lower(coalesce(auth.jwt() ->> 'email', '')) in (
      'info@connectmediasolutions.in',
      'rajat.mahendra4u@gmail.com'
    )
  );
$$;

-- 4. Index for fast monthly per-user export counts
create index if not exists idx_client_pdf_exports_user_created_at
  on public.client_pdf_exports (user_id, created_at desc);

-- 5. RPC: returns the caller's current UTC calendar-month quotation usage & quota status
create or replace function public.get_monthly_quote_usage()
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
  v_role text := '';
  v_is_active boolean := false;
  v_is_unlimited boolean := false;
  v_is_pro boolean := false;
  v_used integer := 0;
  v_limit integer := 0;
  v_remaining integer := 0;
begin
  if v_uid is null then
    raise exception 'AUTH_REQUIRED: Please sign in to check quotation quota'
      using errcode = '28000';
  end if;

  select
    lower(coalesce(p.plan_tier, 'free')),
    lower(coalesce(p.subscription_status, 'inactive')),
    p.expires_at,
    coalesce(p.is_admin, false),
    lower(coalesce(p.role, ''))
  into
    v_plan_tier,
    v_sub_status,
    v_expires_at,
    v_is_admin,
    v_role
  from public.profiles p
  where p.id = v_uid;

  v_is_active := (v_sub_status = 'active' and v_expires_at is not null and v_expires_at > now());
  v_is_unlimited := public.has_unlimited_wallpro_access(v_uid);
  v_is_pro := (v_is_active and v_plan_tier in ('pro', 'enterprise'));

  select count(*)::integer
  into v_used
  from public.client_pdf_exports e
  where e.user_id = v_uid
    and e.created_at >= v_month_start
    and e.created_at < v_month_end;

  if v_is_unlimited then
    return jsonb_build_object(
      'used', v_used,
      'limit', null,
      'remaining', null,
      'unlimited', true,
      'allowed', true,
      'period_start', v_month_start,
      'period_end', v_month_end,
      'plan_tier', case when v_is_active then v_plan_tier else 'free' end,
      'is_admin', (v_is_admin or v_role in ('admin', 'owner'))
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
    'used', v_used,
    'limit', v_limit,
    'remaining', v_remaining,
    'unlimited', false,
    'allowed', (v_is_pro and v_used < v_limit),
    'period_start', v_month_start,
    'period_end', v_month_end,
    'plan_tier', case when v_is_active then v_plan_tier else 'free' end,
    'is_admin', false
  );
end;
$$;

revoke all on function public.get_monthly_quote_usage() from public;
revoke all on function public.get_monthly_quote_usage() from anon;
grant execute on function public.get_monthly_quote_usage() to authenticated;

revoke all on function public.has_unlimited_wallpro_access(uuid) from public;
revoke all on function public.has_unlimited_wallpro_access(uuid) from anon;
grant execute on function public.has_unlimited_wallpro_access(uuid) to authenticated;

-- 6. Server-side trigger enforcing the 20/month Pro quota & active plan on client_pdf_exports
create or replace function public.enforce_pro_monthly_pdf_quota()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_month_start timestamptz := date_trunc('month', now() at time zone 'utc') at time zone 'utc';
  v_month_end timestamptz := (date_trunc('month', now() at time zone 'utc') + interval '1 month') at time zone 'utc';
  v_is_unlimited boolean := false;
  v_is_pro boolean := false;
  v_used integer := 0;
begin
  -- Unlimited access for active Enterprise or Admin/Owner accounts
  v_is_unlimited := public.has_unlimited_wallpro_access(new.user_id);
  if v_is_unlimited then
    return new;
  end if;

  -- Confirm active Pro plan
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
    raise exception 'PLAN_REQUIRED: Active Pro or Enterprise subscription required to export quotations.'
      using errcode = '42501';
  end if;

  -- Serialize concurrent inserts per user in the same month using a transaction-scoped advisory lock
  perform pg_advisory_xact_lock(hashtext('wallpro_quota:' || new.user_id::text));

  select count(*)::integer
  into v_used
  from public.client_pdf_exports e
  where e.user_id = new.user_id
    and e.created_at >= v_month_start
    and e.created_at < v_month_end;

  if v_used >= 20 then
    raise exception 'PRO_MONTHLY_QUOTA_EXCEEDED: Monthly Pro limit reached (20/20 quotations). Upgrade to Enterprise for unlimited quotations.'
      using errcode = 'P0001';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_enforce_pro_monthly_pdf_quota on public.client_pdf_exports;
create trigger trg_enforce_pro_monthly_pdf_quota
  before insert on public.client_pdf_exports
  for each row
  execute function public.enforce_pro_monthly_pdf_quota();
