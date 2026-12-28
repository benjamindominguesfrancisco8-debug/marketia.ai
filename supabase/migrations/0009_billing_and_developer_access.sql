-- MARKETIA.AI — billing, subscriptions, payments and one-time developer access.
create table if not exists public.billing_subscriptions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null unique references public.organizations(id) on delete cascade,
  plan_key text not null check (plan_key in ('free','starter','pro','business')),
  billing_period text not null check (billing_period in ('free','monthly','quarterly','annual','developer')),
  status text not null check (status in ('active','pending','past_due','canceled','expired')),
  provider text check (provider in ('mercadopago','developer','manual')),
  provider_subscription_id text,
  current_period_start timestamptz not null default now(),
  current_period_end timestamptz,
  generations_limit integer not null check (generations_limit >= -1),
  brands_limit integer not null check (brands_limit >= -1),
  is_developer_grant boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists billing_subscriptions_status_end_idx
  on public.billing_subscriptions(status,current_period_end);

create table if not exists public.billing_payments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete restrict,
  plan_key text not null check (plan_key in ('starter','pro','business')),
  billing_period text not null check (billing_period in ('monthly','quarterly','annual')),
  amount_cents integer not null check (amount_cents > 0),
  currency text not null default 'BRL' check (currency = 'BRL'),
  provider text not null default 'mercadopago' check (provider = 'mercadopago'),
  external_reference uuid not null unique default gen_random_uuid(),
  provider_payment_id text unique,
  provider_subscription_id text,
  checkout_url text,
  status text not null default 'pending' check (status in ('pending','approved','rejected','cancelled','refunded','charged_back','expired')),
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists billing_payments_org_created_idx
  on public.billing_payments(organization_id,created_at desc);
create index if not exists billing_payments_status_created_idx
  on public.billing_payments(status,created_at);

create table if not exists public.developer_access_codes (
  id uuid primary key default gen_random_uuid(),
  code_hash text not null unique,
  created_by uuid references auth.users(id) on delete set null,
  expires_at timestamptz not null,
  redeemed_at timestamptz,
  redeemed_by uuid references auth.users(id) on delete set null,
  organization_id uuid references public.organizations(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists developer_access_codes_expiry_idx
  on public.developer_access_codes(expires_at) where redeemed_at is null;

alter table public.billing_subscriptions enable row level security;
alter table public.billing_payments enable row level security;
alter table public.developer_access_codes enable row level security;

insert into public.permissions(key,description) values
  ('billing.view','Visualizar plano, pagamentos e situação da cobrança da organização'),
  ('billing.manage','Contratar, alterar e gerenciar a cobrança da organização')
on conflict (key) do update set description=excluded.description;

insert into public.role_permissions(role,permission_key) values
  ('owner','billing.view'),('owner','billing.manage'),
  ('admin','billing.view'),('admin','billing.manage'),
  ('manager','billing.view')
on conflict (role,permission_key) do nothing;

drop policy if exists "Billing viewers can read organization subscription" on public.billing_subscriptions;
create policy "Billing viewers can read organization subscription"
on public.billing_subscriptions for select to authenticated
using (public.has_org_permission(organization_id,'billing.view'));

drop policy if exists "Billing viewers can read organization payments" on public.billing_payments;
create policy "Billing viewers can read organization payments"
on public.billing_payments for select to authenticated
using (public.has_org_permission(organization_id,'billing.view'));

-- Developer codes are intentionally inaccessible through the client Data API.
revoke all on public.developer_access_codes from anon, authenticated;
revoke all on public.billing_subscriptions from anon;
revoke all on public.billing_payments from anon;

create or replace function public.redeem_developer_access_code(
  p_code_hash text,
  p_organization_id uuid
) returns jsonb
language plpgsql
security definer
set search_path=''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_code public.developer_access_codes%rowtype;
begin
  if v_user_id is null then raise exception 'authentication required'; end if;
  if p_code_hash is null or char_length(p_code_hash) <> 64 then raise exception 'invalid code'; end if;
  if not exists (
    select 1 from public.organization_members
    where organization_id=p_organization_id and user_id=v_user_id and role in ('owner','admin')
  ) then raise exception 'only organization owners and admins can redeem developer access'; end if;

  select * into v_code
  from public.developer_access_codes
  where code_hash=p_code_hash and redeemed_at is null and expires_at > now()
  for update;

  if not found then raise exception 'code is invalid, expired or already used'; end if;

  update public.developer_access_codes
  set redeemed_at=now(), redeemed_by=v_user_id, organization_id=p_organization_id
  where id=v_code.id;

  insert into public.billing_subscriptions(
    organization_id,plan_key,billing_period,status,provider,
    current_period_start,current_period_end,generations_limit,strategies_limit,brands_limit,is_developer_grant
  ) values (
    p_organization_id,'business','developer','active','developer',
    now(),null,-1,-1,-1,true
  )
  on conflict (organization_id) do update set
    plan_key='business',
    billing_period='developer',
    status='active',
    provider='developer',
    current_period_start=now(),
    current_period_end=null,
    generations_limit=-1,
    strategies_limit=-1,
    brands_limit=-1,
    is_developer_grant=true,
    updated_at=now();

  insert into public.audit_logs(organization_id,actor_user_id,action,resource_type,resource_id,metadata)
  values(p_organization_id,v_user_id,'developer.access_redeemed','subscription',p_organization_id::text,
    jsonb_build_object('code_id',v_code.id));

  return jsonb_build_object('success',true,'plan','business','developer_access',true);
end;
$$;
revoke all on function public.redeem_developer_access_code(text,uuid) from public;
grant execute on function public.redeem_developer_access_code(text,uuid) to authenticated;

-- Monthly generation accounting. The chat API checks the allowance before invoking the model.
create table if not exists public.ai_generation_usage (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  usage_month date not null,
  generation_count integer not null default 0 check (generation_count >= 0),
  updated_at timestamptz not null default now(),
  primary key (organization_id, usage_month)
);
alter table public.ai_generation_usage enable row level security;
revoke all on public.ai_generation_usage from anon, authenticated;

create or replace function public.check_ai_plan_allowance(p_organization_id uuid)
returns jsonb
language plpgsql
security definer
set search_path=''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_plan text := 'free';
  v_limit integer := 10;
  v_used integer := 0;
  v_month date := date_trunc('month',now())::date;
begin
  if v_user_id is null then raise exception 'authentication required'; end if;
  if not public.has_org_permission(p_organization_id,'ai.use') then raise exception 'permission denied'; end if;
  select plan_key,generations_limit into v_plan,v_limit
  from public.billing_subscriptions
  where organization_id=p_organization_id and status='active'
    and (current_period_end is null or current_period_end > now())
  limit 1;
  if not found then v_plan := 'free'; v_limit := 10; end if;
  if v_limit < 0 then return jsonb_build_object('allowed',true,'plan',v_plan,'limit',-1,'used',0,'remaining',-1); end if;
  select generation_count into v_used from public.ai_generation_usage
    where organization_id=p_organization_id and usage_month=v_month;
  v_used := coalesce(v_used,0);
  return jsonb_build_object('allowed',v_used < v_limit,'plan',v_plan,'limit',v_limit,'used',v_used,'remaining',greatest(v_limit-v_used,0));
end;
$$;

create or replace function public.record_ai_generation(p_organization_id uuid)
returns void
language plpgsql
security definer
set search_path=''
as $$
declare
  v_user_id uuid := (select auth.uid());
begin
  if v_user_id is null then raise exception 'authentication required'; end if;
  if not public.has_org_permission(p_organization_id,'ai.use') then raise exception 'permission denied'; end if;
  insert into public.ai_generation_usage(organization_id,usage_month,generation_count)
  values(p_organization_id,date_trunc('month',now())::date,1)
  on conflict (organization_id,usage_month) do update
    set generation_count=public.ai_generation_usage.generation_count+1,updated_at=now();
end;
$$;
revoke all on function public.check_ai_plan_allowance(uuid) from public;
revoke all on function public.record_ai_generation(uuid) from public;
grant execute on function public.check_ai_plan_allowance(uuid) to authenticated;
grant execute on function public.record_ai_generation(uuid) to authenticated;

create table if not exists public.billing_payment_events (
  id uuid primary key default gen_random_uuid(),
  billing_payment_id uuid not null references public.billing_payments(id) on delete cascade,
  provider_payment_id text not null unique,
  amount_cents integer not null check (amount_cents > 0),
  status text not null,
  created_at timestamptz not null default now()
);
alter table public.billing_payment_events enable row level security;
revoke all on public.billing_payment_events from anon, authenticated;

-- Atomic quota reservation prevents concurrent requests from exceeding the monthly plan allowance.
create or replace function public.consume_ai_generation(p_organization_id uuid)
returns jsonb
language plpgsql
security definer
set search_path=''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_plan text := 'free';
  v_limit integer := 10;
  v_used integer := 0;
  v_month date := date_trunc('month',now())::date;
begin
  if v_user_id is null then raise exception 'authentication required'; end if;
  if not public.has_org_permission(p_organization_id,'ai.use') then raise exception 'permission denied'; end if;
  select plan_key,generations_limit into v_plan,v_limit
  from public.billing_subscriptions
  where organization_id=p_organization_id and status='active'
    and (current_period_end is null or current_period_end > now())
  for update;
  if not found then v_plan := 'free'; v_limit := 10; end if;
  if v_limit < 0 then
    return jsonb_build_object('allowed',true,'plan',v_plan,'limit',-1,'used',0,'remaining',-1);
  end if;
  insert into public.ai_generation_usage(organization_id,usage_month,generation_count)
  values(p_organization_id,v_month,0)
  on conflict (organization_id,usage_month) do nothing;
  select generation_count into v_used from public.ai_generation_usage
  where organization_id=p_organization_id and usage_month=v_month for update;
  if v_used >= v_limit then
    return jsonb_build_object('allowed',false,'plan',v_plan,'limit',v_limit,'used',v_used,'remaining',0);
  end if;
  update public.ai_generation_usage set generation_count=generation_count+1,updated_at=now()
  where organization_id=p_organization_id and usage_month=v_month;
  return jsonb_build_object('allowed',true,'plan',v_plan,'limit',v_limit,'used',v_used+1,'remaining',greatest(v_limit-v_used-1,0));
end;
$$;

create or replace function public.release_ai_generation(p_organization_id uuid)
returns void
language plpgsql
security definer
set search_path=''
as $$
begin
  if auth.uid() is null then raise exception 'authentication required'; end if;
  if not public.has_org_permission(p_organization_id,'ai.use') then raise exception 'permission denied'; end if;
  update public.ai_generation_usage
  set generation_count=greatest(generation_count-1,0),updated_at=now()
  where organization_id=p_organization_id and usage_month=date_trunc('month',now())::date;
end;
$$;
revoke all on function public.consume_ai_generation(uuid) from public;
revoke all on function public.release_ai_generation(uuid) from public;
grant execute on function public.consume_ai_generation(uuid) to authenticated;
grant execute on function public.release_ai_generation(uuid) to authenticated;

-- The webhook calls this function only after independently verifying the Mercado Pago payment.
-- Event insertion and entitlement activation are atomic and idempotent.
create or replace function public.activate_billing_payment(
  p_billing_payment_id uuid,
  p_provider_payment_id text,
  p_amount_cents integer
) returns jsonb
language plpgsql
security definer
set search_path=''
as $$
declare
  v_payment public.billing_payments%rowtype;
  v_period_start timestamptz;
  v_period_end timestamptz;
  v_months integer;
  v_plan_limits record;
  v_inserted integer;
begin
  if auth.role() <> 'service_role' then raise exception 'service role required'; end if;
  select * into v_payment from public.billing_payments
    where id=p_billing_payment_id for update;
  if not found then raise exception 'billing payment not found'; end if;
  if v_payment.amount_cents <> p_amount_cents then raise exception 'amount mismatch'; end if;
  if v_payment.status='approved' and v_payment.provider_payment_id=p_provider_payment_id then
    return jsonb_build_object('activated',false,'duplicate',true);
  end if;

  insert into public.billing_payment_events(billing_payment_id,provider_payment_id,amount_cents,status)
  values(v_payment.id,p_provider_payment_id,p_amount_cents,'approved')
  on conflict(provider_payment_id) do nothing;
  get diagnostics v_inserted = row_count;
  if v_inserted=0 then return jsonb_build_object('activated',false,'duplicate',true); end if;

  v_months := case v_payment.billing_period
    when 'monthly' then 1 when 'quarterly' then 3 when 'annual' then 12 else 1 end;
  select current_period_end into v_period_end
  from public.billing_subscriptions where organization_id=v_payment.organization_id for update;
  v_period_start := greatest(now(),coalesce(v_period_end,now()));
  v_period_end := v_period_start + make_interval(months => v_months);
  select generations,strategies,brands into v_plan_limits from (
    values ('starter',100,100,1),('pro',300,300,3),('business',1000,1000,10)
  ) as plan_limits(plan_key,generations,strategies,brands)
  where plan_key=v_payment.plan_key;

  update public.billing_payments set status='approved',provider_payment_id=p_provider_payment_id,
    approved_at=now(),updated_at=now() where id=v_payment.id;
  insert into public.billing_subscriptions(
    organization_id,plan_key,billing_period,status,provider,provider_subscription_id,
    current_period_start,current_period_end,generations_limit,strategies_limit,brands_limit,is_developer_grant,updated_at
  ) values (
    v_payment.organization_id,v_payment.plan_key,v_payment.billing_period,'active','mercadopago',
    v_payment.provider_subscription_id,v_period_start,v_period_end,
    v_plan_limits.generations,v_plan_limits.strategies,v_plan_limits.brands,false,now()
  )
  on conflict(organization_id) do update set
    plan_key=excluded.plan_key,billing_period=excluded.billing_period,status='active',
    provider='mercadopago',provider_subscription_id=excluded.provider_subscription_id,
    current_period_start=excluded.current_period_start,current_period_end=excluded.current_period_end,
    generations_limit=excluded.generations_limit,strategies_limit=excluded.strategies_limit,brands_limit=excluded.brands_limit,
    is_developer_grant=false,updated_at=now();

  insert into public.audit_logs(organization_id,actor_user_id,action,resource_type,resource_id,metadata)
  values(v_payment.organization_id,v_payment.user_id,'billing.subscription_activated','subscription',
    v_payment.organization_id::text,jsonb_build_object('payment_id',v_payment.id,'provider_payment_id',p_provider_payment_id,
      'plan',v_payment.plan_key,'period',v_payment.billing_period,'amount_cents',p_amount_cents));
  return jsonb_build_object('activated',true,'period_end',v_period_end);
end;
$$;
revoke all on function public.activate_billing_payment(uuid,text,integer) from public,anon,authenticated;
grant execute on function public.activate_billing_payment(uuid,text,integer) to service_role;

alter table public.billing_subscriptions
  add column if not exists strategies_limit integer not null default 10 check (strategies_limit >= -1);

create table if not exists public.ai_strategy_usage (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  usage_month date not null,
  strategy_count integer not null default 0 check (strategy_count >= 0),
  updated_at timestamptz not null default now(),
  primary key (organization_id, usage_month)
);
alter table public.ai_strategy_usage enable row level security;
revoke all on public.ai_strategy_usage from anon, authenticated;

create or replace function public.consume_ai_strategy(p_organization_id uuid)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare
  v_plan text := 'free';
  v_limit integer := 10;
  v_used integer := 0;
  v_month date := date_trunc('month',now())::date;
begin
  if auth.uid() is null then raise exception 'authentication required'; end if;
  if not public.has_org_permission(p_organization_id,'ai.use') then raise exception 'permission denied'; end if;
  select plan_key,strategies_limit into v_plan,v_limit
  from public.billing_subscriptions
  where organization_id=p_organization_id and status='active'
    and (current_period_end is null or current_period_end > now())
  for update;
  if not found then v_plan := 'free'; v_limit := 10; end if;
  if v_limit < 0 then return jsonb_build_object('allowed',true,'plan',v_plan,'limit',-1,'used',0,'remaining',-1); end if;
  insert into public.ai_strategy_usage(organization_id,usage_month,strategy_count)
  values(p_organization_id,v_month,0) on conflict (organization_id,usage_month) do nothing;
  select strategy_count into v_used from public.ai_strategy_usage
  where organization_id=p_organization_id and usage_month=v_month for update;
  if v_used >= v_limit then return jsonb_build_object('allowed',false,'plan',v_plan,'limit',v_limit,'used',v_used,'remaining',0); end if;
  update public.ai_strategy_usage set strategy_count=strategy_count+1,updated_at=now()
  where organization_id=p_organization_id and usage_month=v_month;
  return jsonb_build_object('allowed',true,'plan',v_plan,'limit',v_limit,'used',v_used+1,'remaining',greatest(v_limit-v_used-1,0));
end;
$$;

create or replace function public.release_ai_strategy(p_organization_id uuid)
returns void language plpgsql security definer set search_path=''
as $$
begin
  if auth.uid() is null then raise exception 'authentication required'; end if;
  if not public.has_org_permission(p_organization_id,'ai.use') then raise exception 'permission denied'; end if;
  update public.ai_strategy_usage set strategy_count=greatest(strategy_count-1,0),updated_at=now()
  where organization_id=p_organization_id and usage_month=date_trunc('month',now())::date;
end;
$$;
revoke all on function public.consume_ai_strategy(uuid) from public;
revoke all on function public.release_ai_strategy(uuid) from public;
grant execute on function public.consume_ai_strategy(uuid) to authenticated;
grant execute on function public.release_ai_strategy(uuid) to authenticated;

alter table public.billing_payments drop constraint if exists billing_payments_status_check;
alter table public.billing_payments add constraint billing_payments_status_check
  check (status in ('pending','approved','rejected','cancelled','refunded','charged_back','expired'));
