-- MARKETIA.AI — AI conversations, message history and per-user request throttling.
create table if not exists public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  created_by uuid not null references auth.users(id),
  title text not null default 'Nova conversa' check(char_length(title) between 1 and 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists ai_conversations_org_updated_idx
  on public.ai_conversations(organization_id,updated_at desc);
alter table public.ai_conversations enable row level security;

drop policy if exists "AI users can read authorized conversations" on public.ai_conversations;
create policy "AI users can read authorized conversations"
on public.ai_conversations for select to authenticated
using(public.has_org_permission(organization_id,'ai.use'));
drop policy if exists "AI users can create conversations" on public.ai_conversations;
create policy "AI users can create conversations"
on public.ai_conversations for insert to authenticated
with check(created_by=(select auth.uid()) and public.has_org_permission(organization_id,'ai.use'));
drop policy if exists "AI users can update own conversations" on public.ai_conversations;
create policy "AI users can update own conversations"
on public.ai_conversations for update to authenticated
using(created_by=(select auth.uid()) and public.has_org_permission(organization_id,'ai.use'))
with check(created_by=(select auth.uid()) and public.has_org_permission(organization_id,'ai.use'));

create table if not exists public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.ai_conversations(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  created_by uuid not null references auth.users(id),
  sender_role text not null check(sender_role in ('user','assistant')),
  content text not null check(char_length(content) between 1 and 20000),
  specialists text[] not null default '{}',
  model text,
  created_at timestamptz not null default now()
);
create index if not exists ai_messages_conversation_created_idx
  on public.ai_messages(conversation_id,created_at);
alter table public.ai_messages enable row level security;

drop policy if exists "AI users can read authorized messages" on public.ai_messages;
create policy "AI users can read authorized messages"
on public.ai_messages for select to authenticated
using(public.has_org_permission(organization_id,'ai.use'));
drop policy if exists "AI users can add messages to own conversations" on public.ai_messages;
create policy "AI users can add messages to own conversations"
on public.ai_messages for insert to authenticated
with check(
  created_by=(select auth.uid())
  and public.has_org_permission(organization_id,'ai.use')
  and exists(select 1 from public.ai_conversations c
    where c.id=ai_messages.conversation_id and c.organization_id=ai_messages.organization_id)
);

create table if not exists public.ai_rate_limits (
  user_id uuid primary key references auth.users(id) on delete cascade,
  window_started_at timestamptz not null,
  request_count integer not null default 0 check(request_count>=0)
);
alter table public.ai_rate_limits enable row level security;
-- No direct policies: this table is only accessed by the guarded function below.

create or replace function public.consume_ai_request(p_limit integer default 12)
returns boolean language plpgsql security definer set search_path=''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_now timestamptz := now();
  v_window timestamptz;
  v_count integer;
begin
  if v_user_id is null then raise exception 'authentication required'; end if;
  if p_limit<1 or p_limit>60 then raise exception 'invalid limit'; end if;
  insert into public.ai_rate_limits(user_id,window_started_at,request_count)
  values(v_user_id,v_now,1)
  on conflict(user_id) do update set
    window_started_at=case when public.ai_rate_limits.window_started_at < v_now-interval '1 minute'
      then v_now else public.ai_rate_limits.window_started_at end,
    request_count=case when public.ai_rate_limits.window_started_at < v_now-interval '1 minute'
      then 1 else public.ai_rate_limits.request_count+1 end
  returning window_started_at,request_count into v_window,v_count;
  return v_count<=p_limit;
end;
$$;
revoke all on function public.consume_ai_request(integer) from public;
grant execute on function public.consume_ai_request(integer) to authenticated;
