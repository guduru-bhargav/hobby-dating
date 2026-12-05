-- ==========================================================================
-- Market-standard features: richer profiles, block & report, match-only
-- messaging, and in-app account deletion.
-- Run in the Supabase SQL editor AFTER 20260106_discover_and_chat.sql.
-- Every step is safe to re-run. The app needs this migration to be applied.
-- ==========================================================================

begin;

-- 1) Richer profiles: a short bio and up to three Hinge-style prompts.
--    prompts is a JSON array of { "q": "<question>", "a": "<answer>" }.
alter table public.profiles
  add column if not exists bio text,
  add column if not exists prompts jsonb not null default '[]'::jsonb;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_bio_length') then
    alter table public.profiles
      add constraint profiles_bio_length check (bio is null or char_length(bio) <= 300);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'profiles_prompts_shape') then
    alter table public.profiles
      add constraint profiles_prompts_shape
      check (jsonb_typeof(prompts) = 'array' and jsonb_array_length(prompts) <= 3);
  end if;
end $$;

-- 1b) Swipes had no delete policy, so "Unlike" / "Unmatch" silently did nothing.
drop policy if exists "swipes: delete own" on public.swipes;
create policy "swipes: delete own" on public.swipes
  for delete to authenticated using (from_user = auth.uid());

-- 2) Blocks. A block hides both people from each other everywhere
--    (Discover, likes, inbox) and stops new messages in either direction.
create table if not exists public.blocks (
  blocker     uuid not null references auth.users (id) on delete cascade,
  blocked     uuid not null references auth.users (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (blocker, blocked),
  constraint blocks_not_self check (blocker <> blocked)
);

alter table public.blocks enable row level security;

-- You only ever see the blocks you made. Who blocked you is never revealed.
drop policy if exists "blocks: read own" on public.blocks;
create policy "blocks: read own" on public.blocks
  for select to authenticated using (blocker = auth.uid());

drop policy if exists "blocks: insert own" on public.blocks;
create policy "blocks: insert own" on public.blocks
  for insert to authenticated with check (blocker = auth.uid());

drop policy if exists "blocks: delete own" on public.blocks;
create policy "blocks: delete own" on public.blocks
  for delete to authenticated using (blocker = auth.uid());

-- Everyone hidden from the caller: people they blocked AND people who blocked them.
-- security definer so the "blocked me" half can be read without exposing the table.
create or replace function public.hidden_user_ids()
returns setof uuid
language sql stable security definer set search_path = public
as $$
  select blocked from public.blocks where blocker = auth.uid()
  union
  select blocker from public.blocks where blocked = auth.uid();
$$;

create or replace function public.is_blocked_pair(a uuid, b uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.blocks
    where (blocker = a and blocked = b) or (blocker = b and blocked = a)
  );
$$;

-- 3) Reports. Members can file reports; only the service role (moderators) can read them.
create table if not exists public.reports (
  id          bigint generated always as identity primary key,
  reporter    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  reported    uuid not null references auth.users (id) on delete cascade,
  reason      text not null check (reason in
                ('fake_profile', 'inappropriate_photos', 'harassment', 'spam_or_scam', 'underage', 'other')),
  details     text check (details is null or char_length(details) <= 1000),
  status      text not null default 'open' check (status in ('open', 'reviewing', 'actioned', 'dismissed')),
  created_at  timestamptz not null default now(),
  constraint reports_not_self check (reporter <> reported)
);

alter table public.reports enable row level security;

drop policy if exists "reports: insert own" on public.reports;
create policy "reports: insert own" on public.reports
  for insert to authenticated with check (reporter = auth.uid());

create index if not exists reports_open_idx on public.reports (created_at desc) where status = 'open';

-- 4) Matches: two people who have liked each other.
create or replace function public.is_match(a uuid, b uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.swipes where from_user = a and to_user = b and action = 'like')
     and exists (select 1 from public.swipes where from_user = b and to_user = a and action = 'like');
$$;

-- 5) Restrictive policies. These are ANDed with whatever permissive policies already
--    exist on conversations / messages, so they only ever narrow access.
--    * a NEW conversation needs a mutual like and no block between the pair
--    * a NEW message is refused if either person has blocked the other
drop policy if exists "conversations: match required" on public.conversations;
create policy "conversations: match required" on public.conversations
  as restrictive for insert to authenticated
  with check (public.is_match(user1, user2) and not public.is_blocked_pair(user1, user2));

create or replace function public.conversation_is_blocked(conv uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.conversations c
    where c.id = conv and public.is_blocked_pair(c.user1, c.user2)
  );
$$;

-- The original insert policy only checked sender_id, so anyone who knew a conversation id
-- could post into it. Only the two participants may send.
drop policy if exists "messages: participants only" on public.messages;
create policy "messages: participants only" on public.messages
  as restrictive for insert to authenticated
  with check (exists (
    select 1 from public.conversations c
    where c.id = conversation_id and auth.uid() in (c.user1, c.user2)
  ));

drop policy if exists "messages: not blocked" on public.messages;
create policy "messages: not blocked" on public.messages
  as restrictive for insert to authenticated
  with check (not public.conversation_is_blocked(conversation_id));

-- Keep messages a sane size
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'messages_length') then
    alter table public.messages
      add constraint messages_length check (char_length(message) between 1 and 2000) not valid;
  end if;
end $$;

-- 6) In-app account deletion (required by the App Store and Google Play).
--    Photos are removed by the app through the Storage API before this runs,
--    because Supabase does not allow deleting storage objects from SQL.
create or replace function public.delete_my_account()
returns void
language plpgsql security definer set search_path = public
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'Not signed in';
  end if;

  delete from public.messages
   where conversation_id in (select id from public.conversations where user1 = me or user2 = me);
  delete from public.notifications where user_id = me;
  delete from public.conversations where user1 = me or user2 = me;
  delete from public.swipes where from_user = me or to_user = me;
  delete from public.blocks where blocker = me or blocked = me;
  delete from public.profiles where user_id = me;
  delete from auth.users where id = me;
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- Helpers are for signed-in members only (Supabase grants new functions to anon by default)
revoke all on function public.hidden_user_ids() from public, anon;
revoke all on function public.is_blocked_pair(uuid, uuid) from public, anon;
revoke all on function public.is_match(uuid, uuid) from public, anon;
revoke all on function public.conversation_is_blocked(uuid) from public, anon;
grant execute on function public.hidden_user_ids() to authenticated;
grant execute on function public.is_blocked_pair(uuid, uuid) to authenticated;
grant execute on function public.is_match(uuid, uuid) to authenticated;
grant execute on function public.conversation_is_blocked(uuid) to authenticated;

-- 7) Recommended, not applied here (existing profile policies are not in this repo):
--    profiles currently expose every column, including latitude, longitude and pin_code,
--    to any signed-in user. The app now only selects public columns, but the API still
--    returns the rest if asked. To close that, move those three columns to a separate
--    owner-only table, or replace direct reads with a view/RPC of public columns.

commit;

-- Make the API see the new functions and columns straight away
notify pgrst, 'reload schema';
