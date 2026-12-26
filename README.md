# Smriti (স্মৃতি)

> **Speak once. Hear them forever.**  
> A voice-first living family memory archive, multi-perspective oral history platform, and relationship-aware calendar built for the **Sarvam Year-End Hackathon** (*Track: Call Family More / Resolution 06*).

![SMRITI — Final Flow & Architecture](docs/architecture.jpg)

---

## Repository Structure

When viewed in [`EgoisticCoder/Smriti`](https://github.com/EgoisticCoder/Smriti):

```text
Smriti/
├── README.md                  # You are here — full architecture, setup & guide
├── docs/
│   └── architecture.jpg       # End-to-end flow & architecture diagram
├── landing-page/              # Standalone editorial landing page (3D GSAP walkthrough)
└── smriti-app/                # Full-stack Next.js App Router voice-first application
    ├── app/                   # Pages (/, /open, /listen, /calendar, /trips, /add, /people, /settings, /reply/[token]) + 34 Node.js API routes
    ├── components/            # Landing 3D GSAP theater + sighted editorial UI + accessible /listen + guest /reply
    ├── hooks/                 # Shared useAudioRecorder (<=30s, hold/tap, level meter, WebView mic detection)
    ├── lib/                   # Supabase SSR/server-only admin, auth guards, dHash/EXIF media, earcons, Sarvam adapters
    ├── supabase/              # Unified hardened SQL migration (001_smriti_unified.sql), config.toml, STORAGE_SETUP.md
    └── scripts/               # verify-security.ts (17 live JWT checks) + eval-questions.json (20 EN/BN/HI/Hinglish Qs)
```

---

## What Smriti Does

1. **Living Multi-Perspective Oral History**: A canonical photo holds **multiple independent attributed voice stories** (`photo_stories`). Original family recordings **always play first** when languages match — zero voice cloning. An optional AI-woven **Combined Story** credits every speaker by name while keeping every raw audio clip intact.
2. **Smart Perceptual Dedup & 30-Day Safe Trash**: Client-side Canvas computes a **64-bit `dHash`** (9×8 grayscale diff) and strips **raw EXIF/GPS bytes** (`<=1600px`, JPEG `0.82`) **before** direct signed upload to Supabase Storage. WhatsApp-compressed copies (Hamming distance `<=6` likely / `7..10` possible) alert Co-Admins; merging keeps both uploaders' credits (`photo_credit_members`), attaches all stories to the higher-res canonical photo, and rests the duplicate in **30-day recoverable Trash**.
3. **Jump-In Moment Recall**: Stories break into timestamped `audio_segments` (`exact` when STT supplies timestamps, `estimated` character-weighted offsets otherwise). Asking *"Oh, we went to the railway station…"* plays a calm 1-line cue then jumps audio straight to `audio.currentTime = start_ms / 1000`.
4. **Relationship-Aware Calendar, Trips & Remembrance Mode**:
   - Auto-groups confirmed photos by date gap + coarse location into editable **Trips** with AI-suggested titles.
   - Rate-limited gentle resurfacing nudges (zero guilt-tripping).
   - Profiles marked **`is_deceased = true`** automatically switch birthdays and nudges to **In Loving Memory** remembrance mode and **suppress `tel:` call buttons** across both API and UI.
5. **Dual-Mode Accessibility (`/listen`)**:
   - Drops Lenis, parallax, backdrop blur, film grain, and pixel fonts completely.
   - High-contrast dark theme (`#0E1126` / `#FFFFFF` / `#FF7A2F`) **plus** Light High-Contrast toggle (`#FFFFFF` / `#11132A`).
   - Oversized touch targets (`min-height: 64px–140px`), `Spacebar` talk & `Esc` stop, **Hold-to-Talk** and **Tap-to-Toggle** modes, `aria-live="polite"` announcements, and synthesized Web Audio earcons unlocked inside user gestures.
6. **Zero-Login Guest Replies (`/reply/[token]`)**: Single-use 48-hour SHA-256 hashed link (max 3 upload attempts, `410 Gone` on replay/expiry, atomic `consume_reply_token()` RPC). Detects WhatsApp in-app browser mic blocking and guides users to Chrome/Safari.
7. **Human-Seeded Face Directory & Full ZIP Export**: Works out of the box from human-confirmed tags (`photo_face_tags`), with an optional per-family-isolated embedding worker (`ENABLE_FACE_CLUSTERING=true`) and one-click Co-Admin biometric purge. Full archive downloads directly as a ZIP via `/api/family/export` + `jszip`.

---

## Sarvam AI Stack (All 6 Verified Live)

| Model | Role in Smriti | Endpoint & Connection |
| :--- | :--- | :--- |
| **`dictate-v1-2026-11-05`** | Transcribes ≤30s family voice stories and spoken questions in EN/BN/HI/Hinglish; detects language & inspects `degraded` fallback | `POST /v2/dictate` (`multipart/form-data`, `context: { text }`, `vocabulary: [{ word }]`, max 10 MB) |
| **`sarvam-105b`** | Tag & `audio_segments` extraction, grounded Q&A JSON, trip titles, multi-speaker Combined Story weave, zero-guilt nudges | `POST /v2/chat/completions` (`reasoning_effort: "none"`, `response_format: { type: "json_object" }`, Zod validated) |
| **`gemma4`** | Neutral archival photo scene captioning (forbids guessing identities/relationships) | `POST /v2/chat/completions` (base64 `data:image/...` URI) |
| **`mayura:v1`** | Warm colloquial cross-language translation while keeping raw audio intact | `POST /translate` (`mode: "modern-colloquial"`, chunked ≤900 chars) |
| **`bulbul:v4-flash`** | 1-line cues, translated summaries, and crisp demo narration MP3s cached privately per family (`audio_cache_stories` deletion cascade) | `POST /text-to-speech` (`pace: 1`, `speech_sample_rate: 24000`, `output_audio_codec: "mp3"`) |
| **`sarvam-prism`** | Calibrated System-1 grounding gate rejecting unrecorded/hallucinated claims (3.5s timeout fallback) | `POST /v2/systemone` (`noul` probability vs `PRISM_THRESHOLD=0.65`, speaker-attributed context) |

### Verified `bulbul:v4-flash` Voice Personas
- **English (`en-IN`)**: `aditi_en_stories` (gentle, low & slow storytelling)
- **Bengali (`bn-IN`)**: `roopa_bn_conversational` (soothing native Bengali voice)
- **Hindi (`hi-IN`)**: `roopa_hi_companion` (soothing, soft-spoken companion)
- **Demo Storyteller (Male EN)**: `shubh_en_narration_gentle` (used for Dadu's Puri trip demo story)

*(Never mix `bulbul:v3` short names like `priya` with `bulbul:v4-flash` persona IDs — Sarvam returns HTTP 400.)*

---

## Running Locally

### Prerequisites
- Node.js `>= 20`
- A [Supabase](https://supabase.com) project (or Supabase CLI)
- A [Sarvam AI](https://www.sarvam.ai) API key

### 1. Install Dependencies
```bash
cd smriti-app   # or repo root when running Smriti_LandingPage directly
npm install
```

### 2. Configure Environment Variables
```bash
cp .env.example .env.local
```
Fill in:
```env
NEXT_PUBLIC_SUPABASE_URL=https://<your-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon-or-publishable-key>
SUPABASE_SERVICE_ROLE_KEY=<service-role-or-secret-key>
NEXT_PUBLIC_SITE_URL=http://localhost:3000

SARVAM_API_KEY=<your-sarvam-key>
SARVAM_BASE_URL=https://api.sarvam.ai
SARVAM_DICTATE_MODEL=dictate-v1-2026-11-05
SARVAM_LLM_MODEL=sarvam-105b
SARVAM_VISION_MODEL=gemma4
SARVAM_TRANSLATE_MODEL=mayura:v1
SARVAM_TTS_MODEL=bulbul:v4-flash
SARVAM_TTS_SPEAKER_EN=aditi_en_stories
SARVAM_TTS_SPEAKER_BN=roopa_bn_conversational
SARVAM_TTS_SPEAKER_HI=roopa_hi_companion
SARVAM_PRISM_MODEL=sarvam-prism
ENABLE_PRISM_GATE=true
PRISM_THRESHOLD=0.65

CRON_SECRET=<generate with: openssl rand -hex 32>
```

### 3. Apply Database Schema & Storage Buckets
1. Run `supabase/migrations/001_smriti_unified.sql` in the Supabase SQL Editor (or via `supabase db query --remote=<ref> --file supabase/migrations/001_smriti_unified.sql`).
2. Follow `supabase/STORAGE_SETUP.md` to create private buckets `smriti-media` and `smriti-demo-assets` (`public = false`, 10 MB cap, audio/image MIME allowlist) and enable **Anonymous Sign-Ins** (+ Email provider for optional account backup).

### 4. Start the App
```bash
npm run dev
```
Open **http://localhost:3000** and click **Try Demo Sandbox** to launch an isolated 48-hour family archive with Dadu, Ma, the Puri Winter Trip, Durga Puja Courtyard, Sunday Kitchen recipe, timestamped jump-in segments, and real spoken Bulbul narration MP3s.

---

## Security & Privacy Model

- **Zero Client Secrets**: `lib/supabase/admin.ts` imports `"server-only"` so builds fail if ever referenced by a Client Component.
- **Secret Tables**: `family_invites`, `question_reply_tokens`, and `usage_counters` have **0 grants and 0 RLS policies** for client roles.
- **Non-Recursive RLS**: `private.is_family_member()` and `private.has_family_role()` live in a locked `private` schema with `SET search_path = ''`.
- **Contact Masking**: `maskMemberContact()` hides `phone_number` and `dob` when `hide_contact_from_members = true` (unless viewer is self or Co-Admin) and forces `can_call = false` for deceased profiles.
- **Direct Browser Uploads**: Photos and voice recordings upload straight to Supabase Storage signed upload URLs — never through Vercel Functions (avoiding the 4.5 MB body cap).
- **Deletion Cascade**: `DELETE /api/stories/[id]` purges every linked `audio_cache` row & cached MP3 file via `audio_cache_stories` before removing the story and raw audio object.
- **Cron Cleanup**: `POST /api/cron/cleanup` (authenticated via `Authorization: Bearer $CRON_SECRET`) deletes expired sandbox Storage files first, removes expired sandbox rows, hard-purges photos past 30-day `trash_expires_at`, and sweeps orphaned anonymous `auth.users`.

---

## Verification Suites

```bash
npm run typecheck
npm run lint
npm run build

# Live JWT security & integrity checklist (17 assertions)
node --env-file=.env.local --import tsx scripts/verify-security.ts
```

20 multilingual evaluation prompts (EN/BN/HI/Hinglish including jump-in recall, remembrance call suppression, guaranteed misses, and prompt-injection tests) live in `scripts/eval-questions.json`.

---

## Deploying to Vercel

1. Connect the repository in Vercel.
2. Add all variables from `.env.example` (setting `NEXT_PUBLIC_SITE_URL` to your Vercel domain and adding that URL to Supabase Auth Redirect URLs).
3. Configure a daily cron job calling `POST /api/cron/cleanup` with `Authorization: Bearer <CRON_SECRET>`.
