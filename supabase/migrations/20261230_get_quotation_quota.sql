-- LED WallPro: Add get_quotation_quota() RPC and harmonize Enterprise/Admin plan resolution
-- Supports schemas using either `public.profiles.plan` or `public.profiles.plan_tier`
-- and ensures `is_admin = true` or `plan/plan_tier = 'enterprise'` always grants full access.

create or replace function public.get_quotation_quota()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
  v_month_start timestamptz := date_trunc('month', now() at time zone 'utc') at time zone 'utc';
  v_month_end timestamptz := (date_trunc('month', now() at time zone 'utc') + interval '1 month') at time zone 'utc';
  v_prof jsonb := null;
  v_plan text := 'free';
  v_sub_status text := 'inactive';
  v_expires_at timestamptz := null;
  v_role text := '';
  v_is_admin boolean := false;
  v_is_enterprise boolean := false;
  v_is_active boolean := false;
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

  -- Primary lookup by user id
  select to_jsonb(p)
  into v_prof
  from public.profiles p
  where p.id = v_uid
  limit 1;

  -- Fallback lookup by email if id row is absent
  if v_prof is null and v_email <> '' then
    select to_jsonb(p)
    into v_prof
    from public.profiles p
    where lower(coalesce(to_jsonb(p) ->> 'email', '')) = v_email
    limit 1;
  end if;

  if v_prof is not null then
    v_plan := lower(coalesce(nullif(v_prof ->> 'plan', ''), nullif(v_prof ->> 'plan_tier', ''), 'free'));
    v_sub_status := lower(coalesce(v_prof ->> 'subscription_status', 'inactive'));
    v_role := lower(coalesce(v_prof ->> 'role', ''));
    v_is_admin := coalesce((v_prof ->> 'is_admin')::boolean, false) or v_role in ('admin', 'owner');
    begin
      v_expires_at := nullif(v_prof ->> 'expires_at', '')::timestamptz;
    exception when others then
      v_expires_at := null;
    end;
  end if;

  if v_email in ('info@connectmediasolutions.in', 'rajat.mahendra4u@gmail.com') then
    v_is_admin := true;
  end if;

  v_is_active := (v_sub_status = 'active' and (v_expires_at is null or v_expires_at > now()));
  v_is_enterprise := (v_plan = 'enterprise');
  v_is_unlimited := (v_is_admin or v_is_enterprise);
  v_is_pro := (v_is_unlimited or (v_plan = 'pro' and v_is_active));

  select count(*)::integer
  into v_used
  from public.client_pdf_exports e
  where e.user_id = v_uid
    and e.created_at >= v_month_start
    and e.created_at < v_month_end;

  if v_is_unlimited then
    return jsonb_build_object(
      'plan', 'enterprise',
      'plan_tier', 'enterprise',
      'is_admin', v_is_admin,
      'is_enterprise', true,
      'unlimited', true,
      'allowed', true,
      'used', v_used,
      'limit', null,
      'remaining', null,
      'period_start', v_month_start,
      'period_end', v_month_end
    );
  end if;

  if v_is_pro then
    v_limit := 20;
    v_remaining := greatest(0, v_limit - v_used);
  end if;

  return jsonb_build_object(
    'plan', case when v_is_pro then 'pro' else 'free' end,
    'plan_tier', case when v_is_pro then 'pro' else 'free' end,
    'is_admin', false,
    'is_enterprise', false,
    'unlimited', false,
    'allowed', (v_is_pro and v_used < v_limit),
    'used', v_used,
    'limit', v_limit,
    'remaining', v_remaining,
    'period_start', v_month_start,
    'period_end', v_month_end
  );
end;
$$;

revoke all on function public.get_quotation_quota() from public;
revoke all on function public.get_quotation_quota() from anon;
grant execute on function public.get_quotation_quota() to authenticated;

-- Harmonize has_unlimited_wallpro_access so `plan = 'enterprise'` or `is_admin = true` always matches
create or replace function public.has_unlimited_wallpro_access(p_uid uuid default auth.uid())
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
  v_prof jsonb := null;
  v_plan text := 'free';
  v_role text := '';
  v_is_admin boolean := false;
begin
  if p_uid is not null then
    select to_jsonb(p)
    into v_prof
    from public.profiles p
    where p.id = p_uid
    limit 1;
  end if;

  if v_prof is null and p_uid = auth.uid() and v_email <> '' then
    select to_jsonb(p)
    into v_prof
    from public.profiles p
    where lower(coalesce(to_jsonb(p) ->> 'email', '')) = v_email
    limit 1;
  end if;

  if v_prof is not null then
    v_plan := lower(coalesce(nullif(v_prof ->> 'plan', ''), nullif(v_prof ->> 'plan_tier', ''), 'free'));
    v_role := lower(coalesce(v_prof ->> 'role', ''));
    v_is_admin := coalesce((v_prof ->> 'is_admin')::boolean, false) or v_role in ('admin', 'owner');
    if v_is_admin or v_plan = 'enterprise' then
      return true;
    end if;
  end if;

  if p_uid = auth.uid() and v_email in ('info@connectmediasolutions.in', 'rajat.mahendra4u@gmail.com') then
    return true;
  end if;

  return false;
end;
$$;

revoke all on function public.has_unlimited_wallpro_access(uuid) from public;
revoke all on function public.has_unlimited_wallpro_access(uuid) from anon;
grant execute on function public.has_unlimited_wallpro_access(uuid) to authenticated;

-- Harmonize get_my_entitlements to read both `plan` and `plan_tier` and email fallback
create or replace function public.get_my_entitlements()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_q jsonb;
begin
  if v_uid is null then
    raise exception 'AUTH_REQUIRED: Sign in required'
      using errcode = '28000';
  end if;

  v_q := public.get_quotation_quota();

  if coalesce((v_q ->> 'unlimited')::boolean, false) then
    return jsonb_build_object(
      'user_id', v_uid,
      'plan', 'enterprise',
      'plan_tier', 'enterprise',
      'is_subscription_active', true,
      'is_pro', true,
      'is_paid', true,
      'is_enterprise', true,
      'is_admin', coalesce((v_q ->> 'is_admin')::boolean, false),
      'has_full_access', true,
      'is_unlimited', true,
      'can_access_3d', true,
      'can_access_studio', true,
      'can_access_structural_3d', true,
      'can_view_pdf_archive', coalesce((v_q ->> 'is_admin')::boolean, false),
      'monthly_quote_limit', null,
      'monthly_quote_used', coalesce((v_q ->> 'used')::integer, 0),
      'monthly_quote_remaining', null,
      'quota_allowed', true,
      'period_start', v_q -> 'period_start',
      'period_end', v_q -> 'period_end'
    );
  end if;

  return jsonb_build_object(
    'user_id', v_uid,
    'plan', v_q ->> 'plan',
    'plan_tier', v_q ->> 'plan_tier',
    'is_subscription_active', ((v_q ->> 'plan') = 'pro'),
    'is_pro', ((v_q ->> 'plan') = 'pro'),
    'is_paid', ((v_q ->> 'plan') = 'pro'),
    'is_enterprise', false,
    'is_admin', false,
    'has_full_access', false,
    'is_unlimited', false,
    'can_access_3d', ((v_q ->> 'plan') <> 'pro'),
    'can_access_studio', ((v_q ->> 'plan') <> 'pro'),
    'can_access_structural_3d', ((v_q ->> 'plan') <> 'pro'),
    'can_view_pdf_archive', false,
    'monthly_quote_limit', coalesce((v_q ->> 'limit')::integer, 0),
    'monthly_quote_used', coalesce((v_q ->> 'used')::integer, 0),
    'monthly_quote_remaining', coalesce((v_q ->> 'remaining')::integer, 0),
    'quota_allowed', coalesce((v_q ->> 'allowed')::boolean, false),
    'period_start', v_q -> 'period_start',
    'period_end', v_q -> 'period_end'
  );
end;
$$;

revoke all on function public.get_my_entitlements() from public;
revoke all on function public.get_my_entitlements() from anon;
grant execute on function public.get_my_entitlements() to authenticated;

-- Atomic credit check/consumption gate called before invoking `notify-pdf-export`.
-- Does not double-count rows because the subsequent insert into `public.client_pdf_exports` persists the export.
create or replace function public.consume_quotation_credit()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_q jsonb;
  v_used integer := 0;
  v_limit integer := 20;
begin
  if v_uid is null then
    raise exception 'AUTH_REQUIRED: Sign in required'
      using errcode = '28000';
  end if;

  -- Serialize concurrent credit checks per user inside the transaction
  perform pg_advisory_xact_lock(hashtextextended('wallpro_credit_' || v_uid::text, 0));

  v_q := public.get_quotation_quota();

  if coalesce((v_q ->> 'unlimited')::boolean, false) then
    return v_q || jsonb_build_object('ok', true, 'consumed', false);
  end if;

  if coalesce(v_q ->> 'plan', 'free') <> 'pro' then
    raise exception 'PLAN_REQUIRED: Active Pro or Enterprise plan required to archive & email quotations.'
      using errcode = '42501';
  end if;

  v_used := coalesce((v_q ->> 'used')::integer, 0);
  v_limit := 20;

  if v_used >= v_limit then
    raise exception 'PRO_MONTHLY_QUOTA_EXCEEDED: Monthly Pro limit reached (20/20 quotations). Upgrade to Enterprise for unlimited access.'
      using errcode = 'P0001';
  end if;

  return v_q || jsonb_build_object(
    'ok', true,
    'consumed', true,
    'limit', v_limit,
    'used', v_used,
    'remaining', greatest(0, v_limit - v_used)
  );
end;
$$;

revoke all on function public.consume_quotation_credit() from public;
revoke all on function public.consume_quotation_credit() from anon;
grant execute on function public.consume_quotation_credit() to authenticated;
