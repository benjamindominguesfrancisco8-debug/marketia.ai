-- MARKETIA.AI — Team directory support and hardened token function lookup.
alter table public.profiles add column if not exists email text;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
  insert into public.profiles(id,full_name,email)
  values(new.id,nullif(trim(new.raw_user_meta_data->>'full_name'),''),lower(new.email))
  on conflict(id) do update set email=excluded.email;
  return new;
end;
$$;

insert into public.profiles(id,full_name,email)
select id,nullif(trim(raw_user_meta_data->>'full_name'),''),lower(email)
from auth.users
on conflict(id) do update set email=excluded.email;

drop policy if exists "Organization members can view teammate profiles" on public.profiles;
create policy "Organization members can view teammate profiles"
on public.profiles for select to authenticated
using (
  exists (
    select 1
    from public.organization_members mine
    join public.organization_members theirs
      on theirs.organization_id=mine.organization_id
    where mine.user_id=(select auth.uid())
      and theirs.user_id=profiles.id
      and public.has_org_permission(mine.organization_id,'members.view')
  )
);

create or replace function public.create_team_invitation(p_organization_id uuid,p_email text,p_role text)
returns text language plpgsql security definer set search_path=''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_actor_role text;
  v_email text := lower(trim(coalesce(p_email,'')));
  v_token text := encode(public.gen_random_bytes(32),'hex');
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
  values(p_organization_id,v_email,p_role,encode(public.digest(v_token,'sha256'),'hex'),v_user_id);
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
    where token_hash=encode(public.digest(p_token,'sha256'),'hex') and accepted_at is null and expires_at>now()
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
