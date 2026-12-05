-- ==========================================================================
-- Engagement: read receipts, "active" status, pause profile, distance.
-- Run AFTER 20261205_market_standards.sql. Safe to re-run.
-- ==========================================================================

begin;

-- 1) Read receipts
alter table public.messages add column if not exists read_at timestamptz;

-- Marks the other person's messages in a conversation as read. security definer because
-- members have no UPDATE policy on messages (and shouldn't: they could edit message text).
create or replace function public.mark_conversation_read(conv uuid)
returns void
language sql volatile security definer set search_path = public
as $$
  update public.messages m
     set read_at = now()
   where m.conversation_id = conv
     and m.sender_id <> auth.uid()
     and m.read_at is null
     and exists (
       select 1 from public.conversations c
       where c.id = conv and auth.uid() in (c.user1, c.user2)
     );
$$;

-- 2) Activity and pause
alter table public.profiles
  add column if not exists last_active_at timestamptz,
  add column if not exists is_paused boolean not null default false;

-- Called when the app opens; writes at most once every 5 minutes per member
create or replace function public.touch_last_active()
returns void
language sql volatile security definer set search_path = public
as $$
  update public.profiles
     set last_active_at = now()
   where user_id = auth.uid()
     and (last_active_at is null or last_active_at < now() - interval '5 minutes');
$$;

-- 3) Distance in whole kilometres (never below 1) from the caller to each id.
--    Coordinates never leave the database; people without a location are omitted.
create or replace function public.distances_to(ids uuid[])
returns table (user_id uuid, km integer)
language sql stable security definer set search_path = public
as $$
  select p.user_id,
         greatest(1, round(
           12742 * asin(sqrt(
             power(sin(radians(p.latitude - me.latitude) / 2), 2) +
             cos(radians(me.latitude)) * cos(radians(p.latitude)) *
             power(sin(radians(p.longitude - me.longitude) / 2), 2)
           ))
         ))::integer
    from public.profiles p
    cross join (select latitude, longitude from public.profiles where user_id = auth.uid()) me
   where p.user_id = any(ids)
     and p.latitude is not null and p.longitude is not null
     and me.latitude is not null and me.longitude is not null;
$$;

revoke all on function public.mark_conversation_read(uuid) from public, anon;
revoke all on function public.touch_last_active() from public, anon;
revoke all on function public.distances_to(uuid[]) from public, anon;
grant execute on function public.mark_conversation_read(uuid) to authenticated;
grant execute on function public.touch_last_active() to authenticated;
grant execute on function public.distances_to(uuid[]) to authenticated;

commit;

notify pgrst, 'reload schema';
