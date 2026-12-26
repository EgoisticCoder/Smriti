# Supabase Storage & Auth Setup for Smriti (স্মৃতি)

## 1. Run the Unified Migration
Execute `supabase/migrations/001_smriti_unified.sql` in the **Supabase SQL Editor** (or via `supabase db push`).

Verify:
- `private.is_family_member` and `private.has_family_role` are NOT executable by `anon`.
- `family_invites`, `question_reply_tokens`, and `usage_counters` have **0 grants** and **0 RLS policies** for client roles.

## 2. Enable Anonymous Sign-Ins & Email Backup
1. Go to **Authentication → Providers → Anonymous Sign-Ins** and enable it.
2. Enable **Email** provider so contributors can optionally back up their session via `supabase.auth.updateUser({ email })`.
3. Add your production URL (`NEXT_PUBLIC_SITE_URL`) and `http://localhost:3000/**` to **Authentication → URL Configuration → Redirect URLs**.
4. Rate-limit auth endpoints in **Authentication → Rate Limits** to prevent anonymous signup abuse.

## 3. Create Private Storage Buckets
Do NOT add any public or client RLS policies to `smriti-media`. All uploads use signed upload URLs minted by `/api/uploads/sign` or `/api/reply/[token]/upload-url`, and all reads use short-lived signed URLs minted by server API routes using `SUPABASE_SERVICE_ROLE_KEY`.

Run this SQL once in the SQL Editor (or create both buckets via **Storage → New Bucket**):

```sql
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'smriti-media',
  'smriti-media',
  false,
  10485760, -- 10 MB hard ceiling
  array[
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/mpeg',
    'audio/ogg',
    'audio/wav',
    'image/jpeg',
    'image/webp'
  ]
)
on conflict (id) do update set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'smriti-demo-assets',
  'smriti-demo-assets',
  false,
  10485760,
  array[
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/mpeg',
    'audio/ogg',
    'audio/wav',
    'image/jpeg',
    'image/webp'
  ]
)
on conflict (id) do update set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;
```

### Optional Demo Seed Assets (`smriti-demo-assets`)
If you upload real consented demo media to `smriti-demo-assets` at these exact paths, `POST /api/sandbox` will automatically copy them into each isolated sandbox family's prefix `{sandbox_family_id}/demo/...`:
- `demo/puri-train.jpg`
- `demo/durga-puja-courtyard.jpg`
- `demo/sunday-kitchen.jpg`
- `demo/dadu-puri-story.mp3`
- `demo/ma-puri-story.mp3`
- `demo/puja-courtyard-story.mp3`
- `demo/kitchen-story.mp3`

When those objects are not yet present in `smriti-demo-assets`, `/api/sandbox` gracefully generates clean valid archival SVG-rendered fallback JPEG? (No — strict MIME allowlist `image/jpeg` + valid minimal WAV audio) so the sandbox ALWAYS boots cleanly with real playable files inside `smriti-media` and zero broken links. Replace them with real consented family recordings for hackathon demo day!

## 4. Scheduled Cleanup Cron
Configure Vercel Cron (or an external scheduler) to send:
```http
POST /api/cron/cleanup
Authorization: Bearer <CRON_SECRET>
```
Run daily (e.g., `0 3 * * *`). It will:
1. Delete Storage objects for expired `is_sandbox` families FIRST.
2. Delete expired sandbox rows from `public.families` (cascading all child rows).
3. Hard-purge photos past their 30-day `trash_expires_at` along with their Storage objects.
4. Remove orphaned anonymous `auth.users` rows that have ZERO rows in `public.family_members`.
