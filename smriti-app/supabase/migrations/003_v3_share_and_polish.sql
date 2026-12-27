-- =====================================================================
-- Smriti V3 Additive Migration: 003_v3_share_and_polish.sql
-- Adds is_sample (honest "Sample voice" badge), follow_up_question
-- cache on photo_stories, and server-only memory_share_tokens for
-- revocable printable QR postcards.
-- NEVER rewrites already-applied migrations (001, 002).
-- =====================================================================

-- 1. Honest "Sample voice" vs "Original voice" marker on photo_stories
alter table public.photo_stories
  add column if not exists is_sample boolean not null default false,
  add column if not exists follow_up_question text check (follow_up_question is null or char_length(follow_up_question) <= 320);

-- Backfill any existing AI/demo stories flagged in V2 so they render "Sample voice"
update public.photo_stories
  set is_sample = true
  where is_ai_audio = true and is_sample = false;

-- 2. Server-only revocable QR share postcard tokens (ZERO client grants/policies)
create table if not exists public.memory_share_tokens (
  token_hash text primary key,
  family_id uuid not null references public.families(id) on delete cascade,
  story_id uuid not null references public.photo_stories(id) on delete cascade,
  created_by uuid references auth.users(id) on delete set null,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_memory_share_tokens_story
  on public.memory_share_tokens(story_id, revoked_at);

create index if not exists idx_memory_share_tokens_family
  on public.memory_share_tokens(family_id);

-- Strict lockdown: RLS enabled, ZERO grants or policies for anon/authenticated
alter table public.memory_share_tokens enable row level security;
revoke all on table public.memory_share_tokens from public, anon, authenticated;
