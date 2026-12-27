# Smriti (স্মৃতি)

> **Speak once. Hear them forever.**  
> A voice-first living family memory album, multi-perspective oral history platform, and relationship-aware calendar built for the **Sarvam Year-End Hackathon** (*Track 6: Call Family More / Resolution 06*).

- **Live URL:** [https://smriti-sarvam.vercel.app](https://smriti-sarvam.vercel.app)
- **Judge Demo Sandbox (Zero Key, Zero APK, Zero USB):** Open the live link and tap **Try Demo Sandbox** to launch an isolated 48-hour family archive (*Puri Winter Trip* with **3 independent voices on 1 photo** — *Dadu (Subir, In Loving Memory)*, *Ma (Ananya)*, and *Riya (Granddaughter)* — plus *Durga Puja Courtyard*, *Sunday Lunch*, an open family question, a helpline number, and clearly labeled **Sample voice** playback).

![SMRITI — Final Flow & Architecture](docs/architecture.jpg)

---

## Sarvam AI Stack (11 Indian Languages Live)

| Model | Role in Smriti | Data Flow & Credit/Cache Controls |
| :--- | :--- | :--- |
| **`dictate-v1-2026-11-05`** | Transcribes ≤30s family voice stories and spoken questions across **11 Indian languages** | `POST /v2/dictate` (`multipart/form-data`, `context: { text }`, `vocabulary: [{ word }]`, max 10 MB); inspects `degraded` on every response |
| **`sarvam-105b`** | Tag & jump-in segment extraction, concise grounded Q&A JSON, 3-voice **Combined Story** synthesis, trip titles, zero-guilt nudges, and **1 Gentle Follow-Up Question** | `POST /v2/chat/completions` (`reasoning_effort: "none"`, `max_tokens >= 1536` headroom, `response_format: { type: "json_object" }`, strict Zod validation + failure logging) |
| **`gemma4`** | Neutral archival photo scene captions (setting, objects, mood only) | `POST /v2/chat/completions` (base64 `data:image/...` URI; never identifies people) |
| **`mayura:v1`** | Warm everyday translation across all 11 Indian languages | `POST /translate` (`mode: "modern-colloquial"`, chunked ≤900 chars under 1,000-char limit) |
| **`bulbul:v4-flash`** | 1-line recall cues, translated snippets, and clearly labeled demo narration MP3s | `POST /text-to-speech` (`pace: 1`, `24000 Hz`, MP3); private per-family `audio_cache` checked **before** every call and purged automatically via `audio_cache_stories` on delete |
| **`sarvam-prism`** *(env-gated)* | Optional calibrated System-1 grounding gate (`ENABLE_PRISM_GATE`) | `POST /v2/systemone` (`noul` probability vs `PRISM_THRESHOLD`, 3.5s timeout fallback) |

### Supported Languages (All 11 Verified Native `bulbul:v4-flash` Personas)

| Language | Code | Persona ID | Language | Code | Persona ID |
| :--- | :--- | :--- | :--- | :--- | :--- |
| English | `en-IN` | `aditi_en_stories` *(demo male: `shubh_en_narration_gentle`)* | Marathi | `mr-IN` | `mrunal_mr_narration` |
| Bengali | `bn-IN` | `roopa_bn_conversational` | Odia | `od-IN` | `soumya_or_stories` |
| Hindi | `hi-IN` | `roopa_hi_companion` | Punjabi | `pa-IN` | `harpreet_pa_narration` |
| Gujarati | `gu-IN` | `pooja_gu_conversational` | Tamil | `ta-IN` | `meenakshi_ta_narration` |
| Kannada | `kn-IN` | `chaitra_kn_narration` | Telugu | `te-IN` | `sravani_te_companion` |
| Malayalam | `ml-IN` | `anagha_ml_companion` | | | |

---

## Key Features (v3)

- **Multi-Perspective Photos (3 Voices, 1 Picture):** Never overwrites relatives' stories. Attach independent clips from *Dadu*, *Ma*, and *Riya* on the same photo, listen individually, or click **Combine Voices** while keeping every original audio file intact.
- **1 Gentle Follow-Up Question (`/add`):** After confirming a story, Smriti suggests one short, warm, grounded follow-up question (cached on `photo_stories.follow_up_question`) with a **Record Reply** button pre-attached to the same photo.
- **Printable A5 QR Memory Postcard (`/memory/[id]/card` & `/share/[token]`):** Local inline QR codes (`qrcode` package — zero third-party QR APIs) pointing to revocable, server-hashed SHA-256 tokens (`memory_share_tokens`, 30-day expiry, `DELETE` -> `410 Gone`). Recipients see **only** that one photo, quote, speaker badge, and Play button.
- **Accessible Easy Listen Mode (`/listen`):** Opaque solid sticky header, zero overlapping controls on 360px mobile screens, **`A+` Large Text toggle** (`smriti_large_text` UI preference), high-contrast Dark/Light themes, Hold-to-Talk & Tap-to-Toggle modes (with race-safe cancellation), Spacebar/Esc keyboard controls, Web Audio earcons unlocked on tap, and concise jump-in recall (`start_ms / 1000 - 0.6s`).
- **Family Dashboard (`/dashboard`), Notifications & Installable PWA:** Persistent desktop pill nav + mobile bottom tab bar (`Home`, `Calendar`, `Add`, `Listen`, `More`), aggregated `/api/dashboard` + client SWR cache, admin helpline phone number surfaced across alerts and Easy Listen Mode, clickable `https://smriti-sarvam.vercel.app` WhatsApp invite cards with one-tap **Copy Code**, **Copy Message**, and **WhatsApp** buttons, standalone PWA manifest (`start_url: "/listen"`), safe offline shell (`public/sw.js`), and scheduled notification cron (`POST /api/cron/notifications`).
- **Honest Voice Badges Everywhere:** **`Original voice`** (real uploaded human audio only), **`Sample voice`** (`is_sample = true` for synthetic demo clips), and **`Translated voice`** (Mayura + Bulbul narration in another language).

---

## What Smriti Refuses to Do

- **No voice cloning** — real uploaded human voices always play first when languages match; TTS is strictly for 1-line cues, translations, and clearly labeled demo samples.
- **No guessing unconfirmed memories or inventing speakers** — Q&A searches confirmed, non-trashed DB rows only, validates returned UUIDs against Postgres, and routes unanswered questions to the family inbox.
- **No auto-dialing** — every `tel:` call button requires an explicit user tap.
- **No call prompts or `tel:` buttons for `"In Loving Memory"` (`is_deceased = true`) profiles** — shifts birthdays, nudges, and `"Ask {Name} next time:"` prompts to gentle remembrance mode (also suppresses call links when `hide_contact_from_members = true`).
- **No silent 7-day deletion of duplicate uploads** — merged duplicates rest safely in recoverable **30-day Trash**.
- **No Sarvam API keys or family archives stored in browser `localStorage`** — all keys stay strictly server-side behind `server-only`, Supabase RLS isolates every family, and private signed URLs expire quickly. Only tiny UI preferences (`smriti_lang`, `smriti_large_text`, active `family_id`) stay in browser storage.

---

## Honest Current Limitations

- The Demo Sandbox uses synthesized **`Sample voice`** clips (explicitly labeled), not real family recordings.
- Jump-in segment timestamps derived proportionally when STT omits exact timestamps are clearly labeled **`estimated`**.
- `Gemma 4` drafts neutral scene descriptions and never identifies people; humans review and confirm.
- Core end-to-end voice QA has focused most heavily on `en-IN`, `bn-IN`, and `hi-IN`; the remaining 8 Indian languages (`gu`, `kn`, `ml`, `mr`, `od`, `pa`, `ta`, `te`) have live `mayura:v1` UI translations and verified `bulbul:v4-flash` native speaker IDs.
- Automatic biometric face-embedding clustering remains off cleanly by default (`ENABLE_FACE_CLUSTERING=false`).

---

## Local Setup & Environment Variables

```bash
npm install
cp .env.example .env.local
```

Configure in `.env.local` (never commit real keys):
- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
- `NEXT_PUBLIC_SITE_URL` *(defaults shareable links to `https://smriti-sarvam.vercel.app` when unset or local)*
- `SARVAM_API_KEY`, `SARVAM_BASE_URL`, `SARVAM_DICTATE_MODEL`, `SARVAM_LLM_MODEL`, `SARVAM_VISION_MODEL`, `SARVAM_TRANSLATE_MODEL`, `SARVAM_TTS_MODEL`, `SARVAM_TTS_SPEAKER_EN`, `SARVAM_TTS_SPEAKER_BN`, `SARVAM_TTS_SPEAKER_HI`, `ENABLE_PRISM_GATE`, `PRISM_THRESHOLD`
- `CRON_SECRET` (`openssl rand -hex 32`)

Apply additive SQL migrations in order:
1. `supabase/migrations/001_smriti_unified.sql`
2. `supabase/migrations/002_v2_upgrades.sql`
3. `supabase/migrations/003_v3_share_and_polish.sql`

Configure private Storage buckets (`smriti-media`, `smriti-demo-assets`) using `supabase/STORAGE_SETUP.md`, then run:

```bash
npm run dev
```

---

## Verification & Pronunciation Scripts

```bash
npx tsc --noEmit
npm run lint
npm run build

# Live JWT security & integrity checklist (requires running server + .env.local)
node --env-file=.env.local --import tsx scripts/verify-security.ts

# Save local gitignored pronunciation test MP3s ("Howrah Express", "Durga Puja", "Puri Trip")
node --env-file=.env.local --import tsx scripts/check-sarvam-audio.ts
```

### Latest Verification Output
```text
PASS: POST /api/families (Family A) -> 201 (got 201)
PASS: POST /api/families (Family B) -> 201
PASS: Listener A joined Family A via invite
PASS: Duplicate join returns status='already_member'
PASS: 23505 rollback kept invite uses_count at 1
PASS: RLS cross-family photos query returned 0 rows
PASS: Cross-family GET /api/memories -> 403 (got 403)
PASS: Direct SELECT on secret table 'family_invites' denied
PASS: Direct SELECT on secret table 'question_reply_tokens' denied
PASS: Direct SELECT on secret table 'memory_share_tokens' denied
PASS: Direct SELECT on secret table 'usage_counters' denied
PASS: RLS cross-family 'audio_cache' query returned 0 rows
PASS: RLS cross-family 'questions' query returned 0 rows
PASS: Listener photo upload sign -> 403
PASS: Listener GET /api/invites -> 403
PASS: Listener GET /api/family/export -> 403
PASS: Listener POST share-card -> 403
PASS: Listener POST follow-up -> 403
PASS: Admin POST share-card -> 201
PASS: GET active share token -> 200 Sample voice
PASS: DELETE share-card revoked -> 200
PASS: GET revoked QR share token -> 410 Gone
PASS: Concurrent reply token race yielded [200, 410] (got [200, 410])
PASS: GET replayed reply token -> 410 Gone
PASS: DELETE /api/stories/[id] -> 200
PASS: Story delete purged linked audio_cache row

ALL SECURITY & INTEGRITY CHECKS PASSED.
```

---

## Vercel Cron Schedules (Optional)
Both endpoints require `Authorization: Bearer <CRON_SECRET>`:
- `POST /api/cron/cleanup` — daily sandbox & 30-day Trash purge
- `POST /api/cron/notifications` — birthday, remembrance, >24h open query, and weekly check-in alerts
