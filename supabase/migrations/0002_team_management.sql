-- MARKETIA.AI — Team management and secure invitations.
-- Invites are shareable links until an email provider is configured.
create table if not exists public.organization_invitations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  email text not null check (email = lower(trim(email))),
  role text not null check (role in ('admin','manager','collaborator')),
  token_hash text not null unique,
  invited_by uuid not null references auth.users(id),
  expires_at timestamptz not null default (now() + interval '7 days'),
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists organization_invitations_org_idx
  on public.organization_invitations(organization_id, created_at desc);
create index if not exists organization_invitations_email_idx
  on public.organization_invitations(email, expires_at) where accepted_at is null;
alter table public.organization_invitations enable row level security;

drop policy if exists "Authorized members can view invitations" on public.organization_invitations;
create policy "Authorized members can view invitations"
on public.organization_invitations for select to authenticated
using (public.has_org_permission(organization_id,'members.manage'));

create or replace function public.create_team_invitation(p_organization_id uuid,p_email text,p_role text)
returns text language plpgsql security definer set search_path=''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_actor_role text;
  v_email text := lower(trim(coalesce(p_email,'')));
  v_token text := encode(gen_random_bytes(32),'hex');
begin
  if v_user_id is null then raise exception 'authentication required'; end if;
  if v_email !~ '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+[.][A-Za-z]{2,}$' or char_length(v_email)>254
    then raise exception 'invalid email'; end if;
  if p_role not in ('admin','manager','collaborator') then raise exception 'invalid role'; end if;
  select role into v_actor_role from public.organization_members
    where organization_id=p_organization_id and user_id=v_user_id;
  if v_actor_role is null or v_actor_role not in ('owner','admin') then raise exception 'permission denied'; end if;
  if v_actor_role='admin' and p_role not in ('manager','collaborator') then
    raise exception 'admins can only invite managers or collaborators';
  end if;
  if exists (select 1 from public.organization_members m join auth.users u on u.id=m.user_id
    where m.organization_id=p_organization_id and lower(u.email)=v_email) then
    raise exception 'user is already a member';
  end if;
  if exists (select 1 from public.organization_invitations i where i.organization_id=p_organization_id
    and i.email=v_email and i.accepted_at is null and i.expires_at>now()) then
    raise exception 'an active invitation already exists';
  end if;
  insert into public.organization_invitations(organization_id,email,role,token_hash,invited_by)
  values(p_organization_id,v_email,p_role,encode(digest(v_token,'sha256'),'hex'),v_user_id);
  insert into public.audit_logs(organization_id,actor_user_id,action,resource_type,metadata)
  values(p_organization_id,v_user_id,'team.invitation_created','invitation',jsonb_build_object('email',v_email,'role',p_role));
  return v_token;
end;
$$;

create or replace function public.accept_team_invitation(p_token text)
returns uuid language plpgsql security definer set search_path=''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_user_email text := lower(coalesce((select auth.jwt()->>'email'),''));
  v_invitation public.organization_invitations%rowtype;
begin
  if v_user_id is null then raise exception 'authentication required'; end if;
  if p_token is null or char_length(p_token)<>64 then raise exception 'invalid invitation'; end if;
  select * into v_invitation from public.organization_invitations
    where token_hash=encode(digest(p_token,'sha256'),'hex') and accepted_at is null and expires_at>now()
    for update;
  if not found then raise exception 'invitation is invalid or expired'; end if;
  if v_user_email='' or v_user_email<>v_invitation.email then raise exception 'sign in with the invited email address'; end if;
  if exists(select 1 from public.organization_members where organization_id=v_invitation.organization_id and user_id=v_user_id)
    then raise exception 'already a member of this organization'; end if;
  insert into public.organization_members(organization_id,user_id,role)
    values(v_invitation.organization_id,v_user_id,v_invitation.role);
  update public.organization_invitations set accepted_at=now() where id=v_invitation.id;
  insert into public.audit_logs(organization_id,actor_user_id,action,resource_type,resource_id)
    values(v_invitation.organization_id,v_user_id,'team.invitation_accepted','invitation',v_invitation.id::text);
  return v_invitation.organization_id;
end;
$$;

create or replace function public.update_team_member_role(p_organization_id uuid,p_member_user_id uuid,p_new_role text)
returns void language plpgsql security definer set search_path=''
as $$
declare
  v_actor_id uuid := (select auth.uid());
  v_actor_role text;
  v_target_role text;
begin
  if v_actor_id is null then raise exception 'authentication required'; end if;
  if p_new_role not in ('admin','manager','collaborator') then raise exception 'invalid role'; end if;
  select role into v_actor_role from public.organization_members where organization_id=p_organization_id and user_id=v_actor_id;
  select role into v_target_role from public.organization_members where organization_id=p_organization_id and user_id=p_member_user_id;
  if v_actor_role is null or v_target_role is null then raise exception 'member not found'; end if;
  if p_member_user_id=v_actor_id then raise exception 'cannot change your own role'; end if;
  if v_target_role='owner' then raise exception 'owner role cannot be changed here'; end if;
  if v_actor_role='owner' then null;
  elsif v_actor_role='admin' and v_target_role in ('manager','collaborator') and p_new_role in ('manager','collaborator') then null;
  else raise exception 'permission denied'; end if;
  update public.organization_members set role=p_new_role where organization_id=p_organization_id and user_id=p_member_user_id;
  insert into public.audit_logs(organization_id,actor_user_id,action,resource_type,resource_id,metadata)
    values(p_organization_id,v_actor_id,'team.member_role_updated','member',p_member_user_id::text,
      jsonb_build_object('from',v_target_role,'to',p_new_role));
end;
$$;

create or replace function public.remove_team_member(p_organization_id uuid,p_member_user_id uuid)
returns void language plpgsql security definer set search_path=''
as $$
declare
  v_actor_id uuid := (select auth.uid());
  v_actor_role text;
  v_target_role text;
begin
  if v_actor_id is null then raise exception 'authentication required'; end if;
  select role into v_actor_role from public.organization_members where organization_id=p_organization_id and user_id=v_actor_id;
  select role into v_target_role from public.organization_members where organization_id=p_organization_id and user_id=p_member_user_id;
  if v_actor_role is null or v_target_role is null then raise exception 'member not found'; end if;
  if p_member_user_id=v_actor_id then raise exception 'use the leave organization flow'; end if;
  if v_target_role='owner' then raise exception 'owner cannot be removed'; end if;
  if v_actor_role='owner' then null;
  elsif v_actor_role='admin' and v_target_role in ('manager','collaborator') then null;
  else raise exception 'permission denied'; end if;
  delete from public.organization_members where organization_id=p_organization_id and user_id=p_member_user_id;
  insert into public.audit_logs(organization_id,actor_user_id,action,resource_type,resource_id)
    values(p_organization_id,v_actor_id,'team.member_removed','member',p_member_user_id::text);
end;
$$;

revoke all on function public.create_team_invitation(uuid,text,text) from public;
revoke all on function public.accept_team_invitation(text) from public;
revoke all on function public.update_team_member_role(uuid,uuid,text) from public;
revoke all on function public.remove_team_member(uuid,uuid) from public;
grant execute on function public.create_team_invitation(uuid,text,text) to authenticated;
grant execute on function public.accept_team_invitation(text) to authenticated;
grant execute on function public.update_team_member_role(uuid,uuid,text) to authenticated;
grant execute on function public.remove_team_member(uuid,uuid) to authenticated;
-- Direct client writes to invitations, memberships and audit history remain disabled.
