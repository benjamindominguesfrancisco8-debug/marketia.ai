-- MARKETIA.AI — Foundation: profiles, organizations, permissions and business onboarding.
-- Run once in the Supabase SQL Editor for the project connected to this app.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 full_name text,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table if not exists public.organizations (
 id uuid primary key default gen_random_uuid(),
 name text not null check(char_length(trim(name)) between 2 and 120),
 created_by uuid not null references auth.users(id),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table if not exists public.organization_members (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 role text not null check(role in ('owner','admin','manager','collaborator')),
 created_at timestamptz not null default now(),
 unique(organization_id,user_id)
);
create index if not exists organization_members_user_idx on public.organization_members(user_id,created_at);

create table if not exists public.permissions(key text primary key,description text not null);
create table if not exists public.role_permissions(
 role text not null check(role in ('owner','admin','manager','collaborator')),
 permission_key text not null references public.permissions(key) on delete cascade,
 primary key(role,permission_key)
);
insert into public.permissions(key,description) values
 ('organization.view','Visualizar dados da organização'),('organization.update','Editar dados da organização'),
 ('members.view','Visualizar equipe'),('members.invite','Convidar pessoas'),('members.manage','Gerenciar membros e cargos'),
 ('billing.view','Visualizar cobrança'),('billing.manage','Gerenciar cobrança'),
 ('library.read','Visualizar arquivos'),('library.write','Adicionar e editar arquivos'),('library.delete','Excluir arquivos'),
 ('analytics.view','Visualizar análises'),('ai.use','Utilizar recursos de IA'),('settings.manage','Gerenciar configurações')
on conflict(key) do nothing;
insert into public.role_permissions(role,permission_key)
select 'owner',key from public.permissions on conflict do nothing;
insert into public.role_permissions(role,permission_key)
select 'admin',key from public.permissions where key <> 'billing.manage' on conflict do nothing;
insert into public.role_permissions(role,permission_key) values
 ('manager','organization.view'),('manager','members.view'),('manager','library.read'),('manager','library.write'),('manager','analytics.view'),('manager','ai.use'),
 ('collaborator','organization.view'),('collaborator','library.read'),('collaborator','ai.use')
on conflict do nothing;

create table if not exists public.business_profiles(
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null unique references public.organizations(id) on delete cascade,
 segment text not null check(char_length(trim(segment)) between 2 and 100),
 company_size text not null check(company_size in ('solo','micro','small','medium','large')),
 target_audience text not null check(char_length(trim(target_audience)) between 10 and 1200),
 primary_goal text not null check(primary_goal in ('more_sales','brand_awareness','leads','retention','organization','other')),
 main_challenge text not null check(char_length(trim(main_challenge)) between 10 and 1200),
 created_by uuid not null references auth.users(id),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table if not exists public.audit_logs(
 id uuid primary key default gen_random_uuid(),
 organization_id uuid references public.organizations(id) on delete set null,
 actor_user_id uuid references auth.users(id) on delete set null,
 action text not null,resource_type text not null,resource_id text,
 metadata jsonb not null default '{}'::jsonb,created_at timestamptz not null default now()
);
create index if not exists audit_logs_org_created_idx on public.audit_logs(organization_id,created_at desc);

create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path=''
as $$ begin new.updated_at=now(); return new; end; $$;
drop trigger if exists profiles_touch_updated_at on public.profiles;
create trigger profiles_touch_updated_at before update on public.profiles for each row execute function public.touch_updated_at();
drop trigger if exists organizations_touch_updated_at on public.organizations;
create trigger organizations_touch_updated_at before update on public.organizations for each row execute function public.touch_updated_at();
drop trigger if exists business_profiles_touch_updated_at on public.business_profiles;
create trigger business_profiles_touch_updated_at before update on public.business_profiles for each row execute function public.touch_updated_at();

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path=''
as $$ begin
 insert into public.profiles(id,full_name) values(new.id,nullif(trim(new.raw_user_meta_data->>'full_name'),''))
 on conflict(id) do nothing;
 return new;
end; $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create or replace function public.has_org_permission(p_organization_id uuid,p_permission text)
returns boolean language sql stable security definer set search_path=''
as $$
 select exists(
  select 1 from public.organization_members m
  join public.role_permissions rp on rp.role=m.role
  where m.organization_id=p_organization_id and m.user_id=(select auth.uid()) and rp.permission_key=p_permission
 );
$$;
create or replace function public.create_organization(p_name text)
returns uuid language plpgsql security definer set search_path=''
as $$
declare v_user_id uuid:=(select auth.uid()); v_organization_id uuid;
begin
 if v_user_id is null then raise exception 'authentication required'; end if;
 if char_length(trim(coalesce(p_name,'')))<2 or char_length(trim(p_name))>120 then raise exception 'invalid organization name'; end if;
 insert into public.organizations(name,created_by) values(trim(p_name),v_user_id) returning id into v_organization_id;
 insert into public.organization_members(organization_id,user_id,role) values(v_organization_id,v_user_id,'owner');
 insert into public.audit_logs(organization_id,actor_user_id,action,resource_type,resource_id)
 values(v_organization_id,v_user_id,'organization.created','organization',v_organization_id::text);
 return v_organization_id;
end; $$;
revoke all on function public.create_organization(text) from public;
grant execute on function public.create_organization(text) to authenticated;
revoke all on function public.has_org_permission(uuid,text) from public;
grant execute on function public.has_org_permission(uuid,text) to authenticated;

alter table public.profiles enable row level security;
alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;
alter table public.permissions enable row level security;
alter table public.role_permissions enable row level security;
alter table public.business_profiles enable row level security;
alter table public.audit_logs enable row level security;

drop policy if exists "Users can read own profile" on public.profiles;
create policy "Users can read own profile" on public.profiles for select to authenticated using(id=(select auth.uid()));
drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile" on public.profiles for update to authenticated using(id=(select auth.uid())) with check(id=(select auth.uid()));
drop policy if exists "Members can view organizations" on public.organizations;
create policy "Members can view organizations" on public.organizations for select to authenticated using(public.has_org_permission(id,'organization.view'));
drop policy if exists "Authorized members can update organizations" on public.organizations;
create policy "Authorized members can update organizations" on public.organizations for update to authenticated using(public.has_org_permission(id,'organization.update')) with check(public.has_org_permission(id,'organization.update'));
drop policy if exists "Members can view organization membership" on public.organization_members;
create policy "Members can view organization membership" on public.organization_members for select to authenticated using(user_id=(select auth.uid()) or public.has_org_permission(organization_id,'members.view'));
drop policy if exists "Members can view business profile" on public.business_profiles;
create policy "Members can view business profile" on public.business_profiles for select to authenticated using(public.has_org_permission(organization_id,'organization.view'));
drop policy if exists "Authorized members can insert business profile" on public.business_profiles;
create policy "Authorized members can insert business profile" on public.business_profiles for insert to authenticated with check(created_by=(select auth.uid()) and public.has_org_permission(organization_id,'organization.update'));
drop policy if exists "Authorized members can update business profile" on public.business_profiles;
create policy "Authorized members can update business profile" on public.business_profiles for update to authenticated using(public.has_org_permission(organization_id,'organization.update')) with check(public.has_org_permission(organization_id,'organization.update'));
drop policy if exists "Owners and admins can view audit logs" on public.audit_logs;
create policy "Owners and admins can view audit logs" on public.audit_logs for select to authenticated using(public.has_org_permission(organization_id,'settings.manage'));
drop policy if exists "Authenticated can read permission catalog" on public.permissions;
create policy "Authenticated can read permission catalog" on public.permissions for select to authenticated using(true);
drop policy if exists "Authenticated can read role permissions" on public.role_permissions;
create policy "Authenticated can read role permissions" on public.role_permissions for select to authenticated using(true);
-- Deliberately no direct client writes to memberships, permission definitions or audit history.


-- Atomic onboarding: organization, owner membership, business profile and audit event
-- are committed together, so a partial setup cannot leave an unusable workspace.
create or replace function public.complete_onboarding(
 p_name text,
 p_segment text,
 p_company_size text,
 p_target_audience text,
 p_primary_goal text,
 p_main_challenge text
)
returns uuid
language plpgsql
security definer
set search_path=''
as $$
declare
 v_user_id uuid:=(select auth.uid());
 v_organization_id uuid;
begin
 if v_user_id is null then raise exception 'authentication required'; end if;
 if char_length(trim(coalesce(p_name,''))) not between 2 and 120 then raise exception 'invalid business name'; end if;
 if char_length(trim(coalesce(p_segment,''))) not between 2 and 100 then raise exception 'invalid business segment'; end if;
 if p_company_size is null or p_company_size not in ('solo','micro','small','medium','large') then raise exception 'invalid company size'; end if;
 if char_length(trim(coalesce(p_target_audience,''))) not between 10 and 1200 then raise exception 'invalid target audience'; end if;
 if p_primary_goal is null or p_primary_goal not in ('more_sales','brand_awareness','leads','retention','organization','other') then raise exception 'invalid primary goal'; end if;
 if char_length(trim(coalesce(p_main_challenge,''))) not between 10 and 1200 then raise exception 'invalid main challenge'; end if;

 insert into public.organizations(name,created_by) values(trim(p_name),v_user_id) returning id into v_organization_id;
 insert into public.organization_members(organization_id,user_id,role) values(v_organization_id,v_user_id,'owner');
 insert into public.business_profiles(organization_id,segment,company_size,target_audience,primary_goal,main_challenge,created_by)
 values(v_organization_id,trim(p_segment),p_company_size,trim(p_target_audience),p_primary_goal,trim(p_main_challenge),v_user_id);
 insert into public.audit_logs(organization_id,actor_user_id,action,resource_type,resource_id)
 values(v_organization_id,v_user_id,'organization.onboarding_completed','organization',v_organization_id::text);
 return v_organization_id;
end;
$$;
revoke all on function public.complete_onboarding(text,text,text,text,text,text) from public;
grant execute on function public.complete_onboarding(text,text,text,text,text,text) to authenticated;

-- Backfill profiles if the migration is applied after test users already exist.
insert into public.profiles(id,full_name)
select id,nullif(trim(raw_user_meta_data->>'full_name'),'') from auth.users
on conflict(id) do nothing;
