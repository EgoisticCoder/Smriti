-- =====================================================================
-- Smriti V2 Upgrades Migration: 002_v2_upgrades.sql
-- Adds admin_support_phone, is_ai_audio flag, in-app notifications,
-- and Web Push subscriptions with strict RLS.
-- =====================================================================

-- 1. Admin support contact phone on families (visible to members so elders can call for help)
alter table public.families
  add column if not exists admin_support_phone text check (admin_support_phone is null or char_length(admin_support_phone) <= 32),
  add column if not exists admin_support_name text check (admin_support_name is null or char_length(admin_support_name) <= 80);

-- 2. Honest AI vs Real Family Voice flag on photo_stories
alter table public.photo_stories
  add column if not exists is_ai_audio boolean not null default false;

-- 3. In-app notifications table (queries, join requests, duplicates, birthdays, reminders, support help)
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  recipient_user_id uuid references auth.users(id) on delete cascade,
  target_role text check (target_role is null or target_role in ('admin', 'contributor', 'listener')),
  kind text not null check (kind in ('query_raised', 'join_request', 'duplicate_found', 'birthday', 'remembrance', 'story_added', 'support_info', 'gentle_checkin', 'reply_received')),
  title text not null check (char_length(title) <= 160),
  body text not null check (char_length(body) <= 600),
  action_url text check (action_url is null or char_length(action_url) <= 240),
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_notifications_family_created
  on public.notifications(family_id, created_at desc);

create index if not exists idx_notifications_recipient
  on public.notifications(recipient_user_id, read_at);

-- 4. Web Push subscriptions (per user/device; strictly private)
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth_key text not null,
  preferred_lang text not null default 'en-IN' check (preferred_lang ~ '^[a-z]{2}-IN$'),
  reminder_hour integer not null default 10 check (reminder_hour between 0 and 23),
  enabled boolean not null default true,
  created_at timestamptz not null default now()
);

-- Enable RLS & lock down grants
alter table public.notifications enable row level security;
alter table public.push_subscriptions enable row level security;

revoke all on table public.notifications, public.push_subscriptions from public, anon, authenticated;
grant select on table public.notifications to authenticated;

drop policy if exists notifications_select on public.notifications;
create policy notifications_select on public.notifications
  for select to authenticated
  using (
    (select private.is_family_member(family_id))
    and (
      recipient_user_id = (select auth.uid())
      or (
        recipient_user_id is null
        and (
          target_role is null
          or (target_role = 'admin' and (select private.has_family_role(family_id, array['admin'])))
          or (target_role = 'contributor' and (select private.has_family_role(family_id, array['admin', 'contributor'])))
          or (target_role = 'listener')
        )
      )
    )
  );
