-- =====================================================================
-- Smriti (স্মৃতি) Unified Hardened Schema & Atomic RPCs
-- Migration: 001_smriti_unified.sql
-- Combines hardened 001_init + 002_fixes + V2 oral history, dedup,
-- timestamped segments, trips, remembrance mode, face directory & audit.
-- =====================================================================

create extension if not exists pgcrypto;

-- 1. Private schema for non-recursive RLS helpers
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

-- 2. All public tables (created BEFORE helper functions & policies)

create table if not exists public.families (
  id uuid primary key default gen_random_uuid(),
  display_name text not null check (char_length(btrim(display_name)) between 1 and 80),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,62}[a-z0-9]$'),
  is_sandbox boolean not null default false,
  owner_user_id uuid references auth.users(id) on delete set null,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.family_members (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 80),
  role text not null check (role in ('admin', 'contributor', 'listener')),
  phone_number text check (phone_number is null or char_length(phone_number) <= 32),
  dob date,
  is_deceased boolean not null default false,
  hide_contact_from_members boolean not null default false,
  preferred_lang text not null default 'en-IN' check (preferred_lang ~ '^[a-z]{2}-IN$'),
  favorite_notes text check (favorite_notes is null or char_length(favorite_notes) <= 1000),
  created_at timestamptz not null default now(),
  unique (family_id, user_id)
);

-- SECRET TABLE: zero client grants, zero RLS policies
create table if not exists public.family_invites (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  role text not null check (role in ('admin', 'contributor', 'listener')),
  code_hash text not null unique,
  requires_approval boolean not null default false,
  max_uses integer not null default 10 check (max_uses between 1 and 500),
  uses_count integer not null default 0 check (uses_count >= 0),
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.join_requests (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  requested_name text not null check (char_length(btrim(requested_name)) between 1 and 80),
  requested_role text not null check (requested_role in ('admin', 'contributor', 'listener')),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reviewed_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.trips (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  title_source text not null default 'ai_suggested' check (title_source in ('ai_suggested', 'admin_edited')),
  start_date date,
  end_date date,
  coarse_location text check (coarse_location is null or char_length(coarse_location) <= 120),
  cover_photo_id uuid,
  summary text check (summary is null or char_length(summary) <= 2000),
  created_at timestamptz not null default now()
);

create table if not exists public.photos (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  trip_id uuid references public.trips(id) on delete set null,
  canonical_uploader_id uuid references public.family_members(id) on delete set null,
  storage_path text not null check (char_length(storage_path) between 3 and 500),
  width integer check (width is null or width > 0),
  height integer check (height is null or height > 0),
  file_size_bytes integer check (file_size_bytes is null or file_size_bytes > 0),
  phash text check (phash is null or phash ~ '^[0-9a-f]{16}$'),
  taken_at timestamptz,
  coarse_location text check (coarse_location is null or char_length(coarse_location) <= 120),
  scene_caption text check (scene_caption is null or char_length(scene_caption) <= 1500),
  caption_status text not null default 'pending' check (caption_status in ('pending', 'processing', 'done', 'skipped', 'failed')),
  caption_error text,
  processing_started_at timestamptz,
  people_member_ids uuid[] not null default '{}',
  occasion text check (occasion is null or char_length(occasion) <= 120),
  fuzzy_date text check (fuzzy_date is null or char_length(fuzzy_date) <= 80),
  duplicate_of_photo_id uuid references public.photos(id) on delete set null,
  duplicate_distance integer check (duplicate_distance is null or (duplicate_distance >= 0 and duplicate_distance <= 64)),
  duplicate_status text not null default 'none' check (duplicate_status in ('none', 'pending_review', 'merged', 'kept_separate')),
  trashed_at timestamptz,
  trash_expires_at timestamptz,
  confirmed_at timestamptz,
  confirmed_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'trips_cover_photo_id_fkey'
  ) then
    alter table public.trips
      add constraint trips_cover_photo_id_fkey
      foreign key (cover_photo_id) references public.photos(id) on delete set null;
  end if;
end $$;

create table if not exists public.photo_credit_members (
  photo_id uuid not null references public.photos(id) on delete cascade,
  member_id uuid not null references public.family_members(id) on delete cascade,
  primary key (photo_id, member_id)
);

create table if not exists public.photo_stories (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  photo_id uuid references public.photos(id) on delete set null,
  trip_id uuid references public.trips(id) on delete set null,
  speaker_member_id uuid references public.family_members(id) on delete set null,
  origin text not null default 'contributor' check (origin in ('contributor', 'guest_reply')),
  audio_path text not null check (char_length(audio_path) between 3 and 500),
  duration_ms integer check (duration_ms is null or (duration_ms >= 0 and duration_ms <= 600000)),
  source_lang text not null default 'en-IN' check (source_lang ~ '^[a-z]{2}-IN$'),
  transcript_raw text,
  transcript_clean text,
  people text[] not null default '{}',
  occasion text check (occasion is null or char_length(occasion) <= 120),
  fuzzy_date text check (fuzzy_date is null or char_length(fuzzy_date) <= 80),
  transcription_status text not null default 'pending' check (transcription_status in ('pending', 'processing', 'done', 'skipped', 'failed')),
  transcription_error text,
  tags_status text not null default 'pending' check (tags_status in ('pending', 'processing', 'done', 'skipped', 'failed')),
  tags_error text,
  segments_status text not null default 'pending' check (segments_status in ('pending', 'processing', 'done', 'skipped', 'failed')),
  processing_started_at timestamptz,
  confirmed_at timestamptz,
  confirmed_by uuid references auth.users(id) on delete set null,
  trashed_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.audio_segments (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  story_id uuid not null references public.photo_stories(id) on delete cascade,
  start_ms integer not null check (start_ms >= 0),
  end_ms integer not null check (end_ms >= start_ms),
  text_snippet text not null check (char_length(text_snippet) <= 1500),
  summary_tag text not null check (char_length(summary_tag) <= 120),
  keywords text[] not null default '{}',
  timestamp_source text not null default 'estimated' check (timestamp_source in ('exact', 'estimated')),
  created_at timestamptz not null default now()
);

create table if not exists public.combined_story_summaries (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  photo_id uuid references public.photos(id) on delete cascade,
  trip_id uuid references public.trips(id) on delete cascade,
  combined_text text not null,
  source_story_ids uuid[] not null default '{}',
  updated_at timestamptz not null default now(),
  check (photo_id is not null or trip_id is not null)
);

create unique index if not exists idx_combined_story_photo
  on public.combined_story_summaries(photo_id)
  where photo_id is not null;

create unique index if not exists idx_combined_story_trip
  on public.combined_story_summaries(trip_id)
  where trip_id is not null;

create table if not exists public.face_clusters (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  member_id uuid references public.family_members(id) on delete set null,
  label_status text not null default 'unlabeled' check (label_status in ('unlabeled', 'suggested', 'confirmed')),
  sample_photo_id uuid references public.photos(id) on delete set null,
  embedding_ref text,
  created_at timestamptz not null default now()
);

create table if not exists public.photo_face_tags (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  photo_id uuid not null references public.photos(id) on delete cascade,
  cluster_id uuid references public.face_clusters(id) on delete set null,
  member_id uuid references public.family_members(id) on delete set null,
  bbox_json jsonb,
  confirmed_by uuid references auth.users(id) on delete set null,
  confirmed_at timestamptz
);

create table if not exists public.audio_cache (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  cache_key text not null,
  storage_path text not null,
  lang text not null check (lang ~ '^[a-z]{2}-IN$'),
  model_id text not null,
  speaker_id text not null,
  created_at timestamptz not null default now(),
  unique (family_id, cache_key)
);

create table if not exists public.audio_cache_stories (
  cache_id uuid not null references public.audio_cache(id) on delete cascade,
  story_id uuid not null references public.photo_stories(id) on delete cascade,
  primary key (cache_id, story_id)
);

create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  asker_member_id uuid references public.family_members(id) on delete set null,
  target_member_id uuid references public.family_members(id) on delete set null,
  question_text text check (question_text is null or char_length(question_text) <= 1000),
  question_audio_path text,
  status text not null default 'open' check (status in ('open', 'answered')),
  answer_story_id uuid references public.photo_stories(id) on delete set null,
  prism_score numeric,
  created_at timestamptz not null default now()
);

-- SECRET TABLE: zero client grants, zero RLS policies
create table if not exists public.question_reply_tokens (
  token_hash text primary key,
  question_id uuid not null unique references public.questions(id) on delete cascade,
  family_id uuid not null references public.families(id) on delete cascade,
  upload_path text,
  upload_attempts integer not null default 0 check (upload_attempts >= 0),
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.nudges_log (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  recipient_member_id uuid references public.family_members(id) on delete cascade,
  nudge_type text not null check (nudge_type in ('resurface', 'birthday', 'remembrance', 'duplicate_review', 'topic_to_call')),
  ref_entity_id uuid,
  title text not null check (char_length(title) <= 160),
  body text not null check (char_length(body) <= 800),
  scheduled_for timestamptz not null default now(),
  dismissed_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  actor_user_id uuid references auth.users(id) on delete set null,
  action text not null check (char_length(action) <= 120),
  target_table text,
  target_id text,
  meta_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- SECRET TABLE: zero client grants, zero RLS policies
create table if not exists public.usage_counters (
  scope_key text not null,
  action text not null,
  window_date date not null default (now() at time zone 'utc')::date,
  count integer not null default 0 check (count >= 0),
  primary key (scope_key, action, window_date)
);

-- Helpful indexes
create index if not exists idx_family_members_user on public.family_members(user_id);
create index if not exists idx_family_members_family on public.family_members(family_id);
create index if not exists idx_photos_family_active on public.photos(family_id, trashed_at, confirmed_at);
create index if not exists idx_photos_trip on public.photos(trip_id);
create index if not exists idx_photos_trash_exp on public.photos(trash_expires_at) where trashed_at is not null;
create index if not exists idx_stories_family_active on public.photo_stories(family_id, trashed_at, confirmed_at);
create index if not exists idx_stories_photo on public.photo_stories(photo_id);
create index if not exists idx_audio_segments_story on public.audio_segments(story_id);
create index if not exists idx_audio_segments_family on public.audio_segments(family_id);
create index if not exists idx_questions_family on public.questions(family_id, status);
create index if not exists idx_nudges_family on public.nudges_log(family_id, dismissed_at);
create index if not exists idx_audit_logs_family on public.audit_logs(family_id, created_at desc);
create index if not exists idx_families_sandbox_exp on public.families(expires_at) where is_sandbox = true;
create index if not exists idx_join_requests_family on public.join_requests(family_id, status);

-- 3. Non-recursive SECURITY DEFINER helpers in private schema
create or replace function private.is_family_member(fid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.family_members fm
    where fm.family_id = fid
      and fm.user_id = (select auth.uid())
  );
$$;

create or replace function private.has_family_role(fid uuid, req_roles text[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.family_members fm
    where fm.family_id = fid
      and fm.user_id = (select auth.uid())
      and fm.role = any(req_roles)
  );
$$;

revoke all on function private.is_family_member(uuid) from public, anon;
grant execute on function private.is_family_member(uuid) to authenticated;

revoke all on function private.has_family_role(uuid, text[]) from public, anon;
grant execute on function private.has_family_role(uuid, text[]) to authenticated;

-- 4. Enable RLS & lock down privileges on ALL tables
alter table public.families enable row level security;
alter table public.family_members enable row level security;
alter table public.family_invites enable row level security;
alter table public.join_requests enable row level security;
alter table public.trips enable row level security;
alter table public.photos enable row level security;
alter table public.photo_credit_members enable row level security;
alter table public.photo_stories enable row level security;
alter table public.audio_segments enable row level security;
alter table public.combined_story_summaries enable row level security;
alter table public.face_clusters enable row level security;
alter table public.photo_face_tags enable row level security;
alter table public.audio_cache enable row level security;
alter table public.audio_cache_stories enable row level security;
alter table public.questions enable row level security;
alter table public.question_reply_tokens enable row level security;
alter table public.nudges_log enable row level security;
alter table public.audit_logs enable row level security;
alter table public.usage_counters enable row level security;

revoke all on table
  public.families,
  public.family_members,
  public.family_invites,
  public.join_requests,
  public.trips,
  public.photos,
  public.photo_credit_members,
  public.photo_stories,
  public.audio_segments,
  public.combined_story_summaries,
  public.face_clusters,
  public.photo_face_tags,
  public.audio_cache,
  public.audio_cache_stories,
  public.questions,
  public.question_reply_tokens,
  public.nudges_log,
  public.audit_logs,
  public.usage_counters
from public, anon, authenticated;

-- Grant SELECT ONLY on non-secret client tables to authenticated
grant select on table
  public.families,
  public.family_members,
  public.join_requests,
  public.trips,
  public.photos,
  public.photo_credit_members,
  public.photo_stories,
  public.audio_segments,
  public.combined_story_summaries,
  public.face_clusters,
  public.photo_face_tags,
  public.audio_cache,
  public.audio_cache_stories,
  public.questions,
  public.nudges_log,
  public.audit_logs
to authenticated;

-- 5. Read-only client RLS policies (ZERO policies on secret tables)
drop policy if exists families_select on public.families;
create policy families_select on public.families
  for select to authenticated
  using ((select private.is_family_member(id)));

drop policy if exists family_members_select on public.family_members;
create policy family_members_select on public.family_members
  for select to authenticated
  using ((select private.is_family_member(family_id)));

drop policy if exists trips_select on public.trips;
create policy trips_select on public.trips
  for select to authenticated
  using ((select private.is_family_member(family_id)));

drop policy if exists photos_select on public.photos;
create policy photos_select on public.photos
  for select to authenticated
  using (
    (confirmed_at is not null and trashed_at is null and (select private.is_family_member(family_id)))
    or (select private.has_family_role(family_id, array['admin', 'contributor']))
  );

drop policy if exists photo_credit_members_select on public.photo_credit_members;
create policy photo_credit_members_select on public.photo_credit_members
  for select to authenticated
  using (
    exists (
      select 1 from public.photos p
      where p.id = photo_credit_members.photo_id
        and (
          (p.confirmed_at is not null and p.trashed_at is null and (select private.is_family_member(p.family_id)))
          or (select private.has_family_role(p.family_id, array['admin', 'contributor']))
        )
    )
  );

drop policy if exists photo_stories_select on public.photo_stories;
create policy photo_stories_select on public.photo_stories
  for select to authenticated
  using (
    (confirmed_at is not null and trashed_at is null and (select private.is_family_member(family_id)))
    or (select private.has_family_role(family_id, array['admin', 'contributor']))
  );

drop policy if exists audio_segments_select on public.audio_segments;
create policy audio_segments_select on public.audio_segments
  for select to authenticated
  using ((select private.is_family_member(family_id)));

drop policy if exists combined_story_summaries_select on public.combined_story_summaries;
create policy combined_story_summaries_select on public.combined_story_summaries
  for select to authenticated
  using ((select private.is_family_member(family_id)));

drop policy if exists face_clusters_select on public.face_clusters;
create policy face_clusters_select on public.face_clusters
  for select to authenticated
  using ((select private.is_family_member(family_id)));

drop policy if exists photo_face_tags_select on public.photo_face_tags;
create policy photo_face_tags_select on public.photo_face_tags
  for select to authenticated
  using ((select private.is_family_member(family_id)));

drop policy if exists audio_cache_select on public.audio_cache;
create policy audio_cache_select on public.audio_cache
  for select to authenticated
  using ((select private.is_family_member(family_id)));

drop policy if exists audio_cache_stories_select on public.audio_cache_stories;
create policy audio_cache_stories_select on public.audio_cache_stories
  for select to authenticated
  using (
    exists (
      select 1 from public.audio_cache ac
      where ac.id = audio_cache_stories.cache_id
        and (select private.is_family_member(ac.family_id))
    )
  );

drop policy if exists questions_select on public.questions;
create policy questions_select on public.questions
  for select to authenticated
  using ((select private.is_family_member(family_id)));

drop policy if exists nudges_log_select on public.nudges_log;
create policy nudges_log_select on public.nudges_log
  for select to authenticated
  using ((select private.is_family_member(family_id)));

drop policy if exists join_requests_select on public.join_requests;
create policy join_requests_select on public.join_requests
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or (select private.has_family_role(family_id, array['admin']))
  );

drop policy if exists audit_logs_select on public.audit_logs;
create policy audit_logs_select on public.audit_logs
  for select to authenticated
  using ((select private.has_family_role(family_id, array['admin'])));

-- 6. Service-role ONLY atomic RPCs

create or replace function public.create_family_with_admin(
  p_display_name text,
  p_slug text,
  p_owner_user_id uuid,
  p_member_name text,
  p_preferred_lang text default 'en-IN',
  p_is_sandbox boolean default false,
  p_expires_at timestamptz default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_family public.families%rowtype;
  v_member public.family_members%rowtype;
begin
  insert into public.families (
    display_name, slug, is_sandbox, owner_user_id, expires_at
  ) values (
    btrim(p_display_name), lower(btrim(p_slug)), p_is_sandbox, p_owner_user_id, p_expires_at
  )
  returning * into v_family;

  insert into public.family_members (
    family_id, user_id, display_name, role, preferred_lang
  ) values (
    v_family.id, p_owner_user_id, btrim(p_member_name), 'admin', p_preferred_lang
  )
  returning * into v_member;

  insert into public.audit_logs (
    family_id, actor_user_id, action, target_table, target_id, meta_json
  ) values (
    v_family.id,
    p_owner_user_id,
    case when p_is_sandbox then 'sandbox_created' else 'family_created' end,
    'families',
    v_family.id::text,
    jsonb_build_object('slug', v_family.slug, 'is_sandbox', v_family.is_sandbox)
  );

  return jsonb_build_object(
    'family_id', v_family.id,
    'slug', v_family.slug,
    'display_name', v_family.display_name,
    'member_id', v_member.id,
    'role', v_member.role
  );
end;
$$;

create or replace function public.redeem_invite(
  p_code_hash text,
  p_user_id uuid,
  p_name text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_invite public.family_invites%rowtype;
  v_member public.family_members%rowtype;
  v_req public.join_requests%rowtype;
begin
  select *
  into v_invite
  from public.family_invites
  where code_hash = p_code_hash
  for update;

  if not found then
    raise exception 'INVITE_NOT_FOUND' using errcode = 'P0002';
  end if;

  if v_invite.revoked_at is not null then
    raise exception 'INVITE_REVOKED' using errcode = 'P0001';
  end if;

  if v_invite.expires_at <= now() then
    raise exception 'INVITE_EXPIRED' using errcode = 'P0001';
  end if;

  if v_invite.uses_count >= v_invite.max_uses then
    raise exception 'INVITE_EXHAUSTED' using errcode = 'P0001';
  end if;

  -- Increment atomically; if inserting family_members raises 23505 (already a member),
  -- the entire RPC transaction rolls back including uses_count!
  update public.family_invites
  set uses_count = uses_count + 1
  where id = v_invite.id;

  if v_invite.requires_approval then
    if exists (
      select 1 from public.family_members
      where family_id = v_invite.family_id and user_id = p_user_id
    ) then
      raise exception 'already_member' using errcode = '23505';
    end if;

    select *
    into v_req
    from public.join_requests
    where family_id = v_invite.family_id
      and user_id = p_user_id
      and status = 'pending'
    limit 1;

    if found then
      raise exception 'REQUEST_ALREADY_PENDING' using errcode = '23505';
    end if;

    insert into public.join_requests (
      family_id, user_id, requested_name, requested_role, status
    ) values (
      v_invite.family_id, p_user_id, btrim(p_name), v_invite.role, 'pending'
    )
    returning * into v_req;

    insert into public.audit_logs (
      family_id, actor_user_id, action, target_table, target_id, meta_json
    ) values (
      v_invite.family_id,
      p_user_id,
      'join_request_created',
      'join_requests',
      v_req.id::text,
      jsonb_build_object('requested_role', v_invite.role)
    );

    return jsonb_build_object(
      'status', 'pending_approval',
      'family_id', v_invite.family_id,
      'join_request_id', v_req.id,
      'role', v_invite.role
    );
  end if;

  insert into public.family_members (
    family_id, user_id, display_name, role, preferred_lang
  ) values (
    v_invite.family_id, p_user_id, btrim(p_name), v_invite.role, 'en-IN'
  )
  returning * into v_member;

  insert into public.audit_logs (
    family_id, actor_user_id, action, target_table, target_id, meta_json
  ) values (
    v_invite.family_id,
    p_user_id,
    'invite_redeemed',
    'family_members',
    v_member.id::text,
    jsonb_build_object('role', v_member.role, 'invite_id', v_invite.id)
  );

  return jsonb_build_object(
    'status', 'joined',
    'family_id', v_invite.family_id,
    'member_id', v_member.id,
    'role', v_member.role
  );
end;
$$;

create or replace function public.consume_reply_token(
  p_token_hash text,
  p_audio_path text,
  p_source_lang text default 'en-IN'
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tok public.question_reply_tokens%rowtype;
  v_q public.questions%rowtype;
  v_story public.photo_stories%rowtype;
begin
  update public.question_reply_tokens
  set consumed_at = now()
  where token_hash = p_token_hash
    and consumed_at is null
    and expires_at > now()
  returning * into v_tok;

  if not found then
    raise exception 'TOKEN_GONE_OR_CONSUMED' using errcode = 'P0002';
  end if;

  select *
  into v_q
  from public.questions
  where id = v_tok.question_id
  for update;

  if not found or v_q.status <> 'open' then
    raise exception 'QUESTION_ALREADY_ANSWERED' using errcode = 'P0001';
  end if;

  insert into public.photo_stories (
    family_id,
    photo_id,
    speaker_member_id,
    origin,
    audio_path,
    source_lang,
    transcription_status,
    tags_status,
    segments_status,
    confirmed_at
  ) values (
    v_q.family_id,
    null,
    v_q.target_member_id,
    'guest_reply',
    p_audio_path,
    p_source_lang,
    'pending',
    'pending',
    'pending',
    now()
  )
  returning * into v_story;

  update public.questions
  set status = 'answered',
      answer_story_id = v_story.id
  where id = v_q.id;

  insert into public.audit_logs (
    family_id, actor_user_id, action, target_table, target_id, meta_json
  ) values (
    v_q.family_id,
    null,
    'guest_reply_consumed',
    'questions',
    v_q.id::text,
    jsonb_build_object('story_id', v_story.id)
  );

  return jsonb_build_object(
    'story_id', v_story.id,
    'question_id', v_q.id,
    'family_id', v_q.family_id
  );
end;
$$;

create or replace function public.merge_duplicate_photo(
  p_family_id uuid,
  p_canonical_id uuid,
  p_duplicate_id uuid,
  p_actor_user_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_first uuid;
  v_second uuid;
  v_canon public.photos%rowtype;
  v_dup public.photos%rowtype;
  v_moved_stories integer := 0;
begin
  if p_canonical_id = p_duplicate_id then
    raise exception 'CANNOT_MERGE_SELF' using errcode = '22023';
  end if;

  -- Lock in deterministic order to avoid deadlocks
  v_first := least(p_canonical_id, p_duplicate_id);
  v_second := greatest(p_canonical_id, p_duplicate_id);

  perform 1 from public.photos
  where id in (v_first, v_second) and family_id = p_family_id
  order by id
  for update;

  select * into v_canon from public.photos
  where id = p_canonical_id and family_id = p_family_id;

  select * into v_dup from public.photos
  where id = p_duplicate_id and family_id = p_family_id;

  if v_canon.id is null or v_dup.id is null then
    raise exception 'PHOTO_NOT_FOUND' using errcode = 'P0002';
  end if;

  -- Re-point stories to canonical photo
  update public.photo_stories
  set photo_id = v_canon.id
  where photo_id = v_dup.id and family_id = p_family_id;
  get diagnostics v_moved_stories = row_count;

  -- Preserve credits for both canonical & duplicate uploaders
  if v_canon.canonical_uploader_id is not null then
    insert into public.photo_credit_members (photo_id, member_id)
    values (v_canon.id, v_canon.canonical_uploader_id)
    on conflict do nothing;
  end if;

  if v_dup.canonical_uploader_id is not null then
    insert into public.photo_credit_members (photo_id, member_id)
    values (v_canon.id, v_dup.canonical_uploader_id)
    on conflict do nothing;
  end if;

  insert into public.photo_credit_members (photo_id, member_id)
  select v_canon.id, pcm.member_id
  from public.photo_credit_members pcm
  where pcm.photo_id = v_dup.id
  on conflict do nothing;

  -- Merge confirmed people tags union & fill missing metadata safely
  update public.photos
  set people_member_ids = array(
        select distinct unnest(coalesce(v_canon.people_member_ids, '{}') || coalesce(v_dup.people_member_ids, '{}'))
      ),
      taken_at = coalesce(v_canon.taken_at, v_dup.taken_at),
      coarse_location = coalesce(v_canon.coarse_location, v_dup.coarse_location),
      trip_id = coalesce(v_canon.trip_id, v_dup.trip_id),
      duplicate_status = case when duplicate_of_photo_id = v_dup.id then 'none' else duplicate_status end,
      duplicate_of_photo_id = case when duplicate_of_photo_id = v_dup.id then null else duplicate_of_photo_id end,
      duplicate_distance = case when duplicate_of_photo_id = v_dup.id then null else duplicate_distance end
  where id = v_canon.id;

  -- Re-point face tags & trip cover photos
  update public.photo_face_tags
  set photo_id = v_canon.id
  where photo_id = v_dup.id and family_id = p_family_id;

  update public.trips
  set cover_photo_id = v_canon.id
  where cover_photo_id = v_dup.id and family_id = p_family_id;

  -- Clear any other duplicate pointers referencing v_dup
  update public.photos
  set duplicate_of_photo_id = v_canon.id
  where duplicate_of_photo_id = v_dup.id and id <> v_canon.id and family_id = p_family_id;

  -- Soft-trash duplicate for 30 days (NEVER auto-delete after 7 days)
  update public.photos
  set duplicate_status = 'merged',
      duplicate_of_photo_id = v_canon.id,
      trashed_at = now(),
      trash_expires_at = now() + interval '30 days'
  where id = v_dup.id;

  -- Dismiss pending duplicate review nudges referencing v_dup or v_canon
  update public.nudges_log
  set dismissed_at = now()
  where family_id = p_family_id
    and nudge_type = 'duplicate_review'
    and dismissed_at is null
    and ref_entity_id in (v_dup.id, v_canon.id);

  insert into public.audit_logs (
    family_id, actor_user_id, action, target_table, target_id, meta_json
  ) values (
    p_family_id,
    p_actor_user_id,
    'duplicate_photo_merged',
    'photos',
    v_canon.id::text,
    jsonb_build_object(
      'canonical_id', v_canon.id,
      'duplicate_id', v_dup.id,
      'moved_stories', v_moved_stories
    )
  );

  return jsonb_build_object(
    'canonical_id', v_canon.id,
    'trashed_duplicate_id', v_dup.id,
    'moved_stories', v_moved_stories
  );
end;
$$;

create or replace function public.check_and_increment_quota(
  p_scope_key text,
  p_action text,
  p_limit integer
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'utc')::date;
  v_new_count integer;
begin
  if p_limit <= 0 then
    return false;
  end if;

  insert into public.usage_counters (scope_key, action, window_date, count)
  values (p_scope_key, p_action, v_today, 1)
  on conflict (scope_key, action, window_date)
  do update set count = public.usage_counters.count + 1
  where public.usage_counters.count < p_limit
  returning count into v_new_count;

  return v_new_count is not null;
end;
$$;

revoke all on function public.create_family_with_admin(text, text, uuid, text, text, boolean, timestamptz) from public, anon, authenticated;
grant execute on function public.create_family_with_admin(text, text, uuid, text, text, boolean, timestamptz) to service_role;

revoke all on function public.redeem_invite(text, uuid, text) from public, anon, authenticated;
grant execute on function public.redeem_invite(text, uuid, text) to service_role;

revoke all on function public.consume_reply_token(text, text, text) from public, anon, authenticated;
grant execute on function public.consume_reply_token(text, text, text) to service_role;

revoke all on function public.merge_duplicate_photo(uuid, uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function public.merge_duplicate_photo(uuid, uuid, uuid, uuid) to service_role;

revoke all on function public.check_and_increment_quota(text, text, integer) from public, anon, authenticated;
grant execute on function public.check_and_increment_quota(text, text, integer) to service_role;
