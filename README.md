# Smriti (স্মৃতি)

> **Speak once. Hear them forever.**  
> A simple, voice-first family memory album, storytelling studio, and birthday calendar built for the **Sarvam Year-End Hackathon** (*Track 6: Call Family More*).

- **Live Website:** [https://smriti-sarvam.vercel.app](https://smriti-sarvam.vercel.app)
- **Pitch Deck (Slides):** [https://smriti-sarvam.vercel.app/pitch-deck.html](https://smriti-sarvam.vercel.app/pitch-deck.html) *(also linked in the website footer)*
- **Demo & Product Showcase Video:** Embedded below and on the home page

## Watch the Demo & Product Showcase

[![Smriti (স্মৃতি) — Watch the Demo & Showcase Video](smriti-app/public/videos/smriti-demo-poster.jpg)](https://smriti-sarvam.vercel.app/#demo-video)

<video src="smriti-app/public/videos/smriti-demo.mp4" controls width="100%" poster="smriti-app/public/videos/smriti-demo-poster.jpg">
  Your browser does not support embedded video. Watch online at <a href="https://smriti-sarvam.vercel.app/#demo-video">smriti-sarvam.vercel.app/#demo-video</a>.
</video>

> **Video chapters (1080p · 2:21):** `0:00` Showcase Intro & New V5 Logo · `0:16` Three Calm Views (Dashboard, Easy Listen, Senior Mode) · `0:32` Sarvam 105B Smart Voice Guide · `0:50` 3 Voices on 1 Photo & 1 Gentle Follow-Up · `1:07` Easy Listen Jump-In & 11 Pure-Script Languages · `1:27` Printable QR Postcard & Revoke (`410 Gone`) · `1:45` Calendar, *In Loving Memory* & Closed-App Web Push · `2:05` 26/26 Security Checks & Try It Live

![SMRITI — Final Flow & Architecture](docs/architecture.jpg)

---

## What Is Smriti? (In Plain English)

Every family has hundreds of photos saved on phones and WhatsApp — but almost none of them keep the **voices and stories** behind those photos.

**Smriti fixes that in 3 simple steps:**
1. **Upload a photo (with or without voice first) & talk up to 3 minutes.** Hidden GPS/location data is removed on your phone before upload, duplicate WhatsApp copies are flagged, recordings longer than 30s auto-split into parallel 28-second WAV clips for fast Sarvam Dictate transcription (zero `ffmpeg` needed), and Smriti suggests **1 gentle follow-up question** after each story.
2. **Let multiple relatives talk about the same photo — strict ownership protection.** On the *Puri Winter Trip* photo, **Dadu**, **Ma**, and **Riya** each record their own version. Nobody gets overwritten: contributors can **add voices to existing photos**, **delete only their own photos & voices**, and **replace only their own voice recording** (never anyone else's). Co-Admins can moderate or combine all perspectives together.
3. **Ask by voice anytime — replies match what you spoke across 11 Indian languages.** Elders open **Easy Listen Mode** (`/listen`) or **Senior Mode** (`/senior`), ask a question (say, in Hindi even while the screen is set to English), and Smriti detects your spoken language and replies & speaks TTS in that language — clearly labeling **Original voice**, **Sample voice**, or **Translated voice**.

---

## Every Feature & Why It's Special

### 1. Printable A5 QR Memory Postcards (`/memory/[id]/card` & `/share/[token]`)
- **Zero-friction access for elders and non-tech relatives:** Print a clean A5 postcard and put it on the fridge or stick it to the back of a framed photo. A grandparent (or a visiting caregiver) simply points their regular phone camera at the QR code and hears that story instantly — **no app login, no invite code, and no digging through menus.**
- **Share one memory without opening the whole vault:** Want to send just one *Puri Trip* memory to a cousin, friend, or wedding guest without giving them your whole family invite code (which unlocks every private album, phone number, and timeline)? The private `memory_share_tokens` link opens **only that one confirmed memory**, expires automatically after 30 days, and has a one-tap **Revoke QR** button that immediately closes it (`410 Gone`).
- **Privacy-first QR codes:** Generated locally right inside the browser (`qrcode` library) — we never send memory links to external QR websites.

### 2. Three Distinct Color-Coded Calm Views for Every Generation
- **Family Dashboard (`/dashboard` — Light Ivory / Dark Espresso toggle):** Built for admins and contributors. Manage members, rename family/profiles, approve join requests, add photos without voice first, answer open questions (*Demo Sandbox offers a safe one-tap **Answer as {Target} (Demo)** shortcut that reverts to normal afterward; real families share private 48h WhatsApp reply links*), merge duplicates, and set a Family Helpline.
- **Easy Listen Mode (`/listen` — Ocean Sapphire studio with Light / Dark toggle):** Built for elders and low-vision users. Features a top memory selector strip, multi-voice speaker tabs, huge Hold/Tap mic button, **`A+` Large Text** toggle, compact **`EN / BN / HI`** switcher, Spacebar/Esc keys, spoken-language auto-TTS, and gentle sound chimes.
- **Senior Mode (`/senior` — Light-Only Calm Sage palette):** Zero menus and zero dark mode — styled directly from the landing page Senior card. Change language by voice, ask about family members/birthdays/helpline, hear Today's Memory, chat naturally, or call the family helper in one tap.

### 3. Single Global 11-Language Engine (440 × 11 = 4,840 Pure-Script Strings)
Use the compact short-code language switcher (**`EN`**, **`BN`**, **`HI`**, **`GU`**, **`KN`**, **`ML`**, **`MR`**, **`OR`**, **`PA`**, **`TA`**, **`TE`**) anywhere in the app to switch **every** screen, sub-section (Calendar, Trips, People, Studio, Settings, Listen, Senior, Reply, QR Postcard), toast, notification, and Bulbul v4 Flash voice simultaneously — all generated via `sarvam-105b` with strict script-purity validation (`trueLeaks=0`). Speaking or typing Hindi while the UI is English automatically replies and speaks TTS in Hindi!

| Language | Code | Spoken Voice Persona (`bulbul:v4-flash`) |
| :--- | :--- | :--- |
| English | `en-IN` | `aditi_en_stories` *(demo male: `shubh_en_narration_gentle`)* |
| Bengali (বাংলা) | `bn-IN` | `roopa_bn_conversational` |
| Hindi (हिन्दी) | `hi-IN` | `roopa_hi_companion` |
| Gujarati (ગુજરાતી) | `gu-IN` | `pooja_gu_conversational` |
| Kannada (ಕನ್ನಡ) | `kn-IN` | `chaitra_kn_narration` |
| Malayalam (മലയാളം) | `ml-IN` | `anagha_ml_companion` |
| Marathi (मराठी) | `mr-IN` | `mrunal_mr_narration` |
| Odia (ଓଡ଼ିଆ) | `od-IN` | `soumya_or_stories` |
| Punjabi (ਪੰਜਾਬੀ) | `pa-IN` | `harpreet_pa_narration` |
| Tamil (தமிழ்) | `ta-IN` | `meenakshi_ta_narration` |
| Telugu (తెలుగు) | `te-IN` | `sravani_te_companion` |

### 4. Smart Voice-Guided Setup (`/open` · Sarvam 105B)
New relatives tap **Start Voice Setup** and speak naturally (e.g., *"I want my family to be named as Test"*). `POST /api/voice-guide/parse` uses **`sarvam-105b`** (`reasoning_effort: "none"`) to extract clean entities (`"Test"`, never filler phrasing), speaks read-back confirmation using **`bulbul:v4-flash`** (`POST /api/tts`), and never speaks private invite codes aloud.

### 5. Family Calendar, *In Loving Memory* & Closed-App Web Push (`/calendar`)
- Birthdays, trips, and past memories appear on one fast monthly calendar (with client caching so switching tabs feels instant) plus an interactive preview right on the landing page.
- Marking a loved one as **In Loving Memory** (`is_deceased = true`) turns their birthday into a gentle remembrance card and **automatically hides all Call buttons and call topics** everywhere in the app.
- Installable as a **Phone App (PWA)** from Chrome or Safari with a 3-step visual setup guide.
- **Full Background Web Push Notifications** (`web-push` + VAPID): tapping **Enable** in the bell subscribes the device via `pushManager.subscribe()` and sends encrypted push alerts **even when the browser/app is closed** for real-time questions, join requests, helpline updates, and daily scheduled reminders (`GET /api/cron/notifications` via `vercel.json` at `10:00 AM IST`). Incoming alerts auto-translate into each subscriber's active language and show spring-animated in-app toast banners when open.
  - Required Vercel env vars for background push: `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, and `CRON_SECRET`.

### 6. Honest Voice Labels & Concise Recall
- **`Original voice`:** Always plays first when a real family member recorded in your language.
- **`Sample voice`:** Clearly flags demo sandbox recordings (`is_sample = true`).
- **`Translated voice`:** Clearly flags AI-translated playback in another language.
- Jump-in playback seeks `0.6s` early so the opening word is never cut off, shows **`(estimated)`** when timestamps are proportional, and shows only the short snippet asked for (full text behind a toggle).

### 7. Zero-Login 48-Hour Family Questions (`/reply/[token]`)
When someone asks a question Smriti doesn't know yet, it refuses to guess and saves it to the family inbox with a private one-time 48-hour WhatsApp link (`https://smriti-sarvam.vercel.app/reply/...`). A relative taps, records up to 30 seconds with no login needed, and the link locks itself after use.

---

## What Happens Behind the Scenes (How Sarvam AI Powers It)

| Sarvam Model | What It Does (Simple Explanation) | Safety / Cost Control |
| :--- | :--- | :--- |
| **Dictate (`dictate-v1-2026-11-05`)** | Turns voice clips (≤30s direct, or up to 3 min via parallel 28s WAV chunks) into text | Auto language detection, 10 MB limit, checks `degraded` fallback |
| **Gemma 4 (`gemma4`)** | Writes a neutral note about the photo's place/mood | Never guesses anyone's face or name |
| **Sarvam 105B (`sarvam-105b`)** | Finds the exact moment asked about, combines 3 voices, writes 1 gentle follow-up question, suggests trip titles | `reasoning_effort: "none"`, safe `max_tokens`, strict JSON checks + cached follow-ups |
| **Mayura (`mayura:v1`)** | Translates buttons, screens & stories warmly across 11 languages | Split into ≤900-char chunks |
| **Bulbul v4 Flash (`bulbul:v4-flash`)** | Speaks short cues, translated snippets & demo narration | Cached privately per family BEFORE calling API; purged automatically on delete |
| **Sarvam Prism (`sarvam-prism`)** | Optional extra truth-check (`ENABLE_PRISM_GATE`) | 3.5s timeout fallback |

---

## What Smriti Refuses to Do

- **No overwriting others' voices** — replacing a voice recording strictly checks speaker ownership (`story.speaker_member_id === viewer.id`); contributors can delete only their own uploaded photos and own voice recordings.
- **No voice cloning** — real uploaded human voices play first whenever languages match.
- **No guessing unconfirmed memories** — searches only confirmed, non-trashed family rows.
- **No auto-dialing** — every `tel:` button requires a deliberate user tap.
- **No call prompts for deceased profiles** — gentle remembrance wording only.
- **No silent 7-day deletion** — merged duplicates rest safely in recoverable **30-day Trash**.
- **No API keys or private archives in browser storage** — keys stay server-side behind `server-only`, Supabase Row-Level Security isolates families, and signed links expire automatically.

---

## How to Run Smriti Locally (Step by Step)

You need **Node.js 20+**, a free **Supabase** account, and a **Sarvam AI** API key.

### Step 1 — Install packages
```bash
npm install
```

### Step 2 — Create your `.env.local` file
```bash
cp .env.example .env.local
```
Open `.env.local` and paste:
- `NEXT_PUBLIC_SUPABASE_URL` (from Supabase Project Settings → API)
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` (publishable/anon key)
- `SUPABASE_SERVICE_ROLE_KEY` (secret/service key — keep private!)
- `NEXT_PUBLIC_SITE_URL=https://smriti-sarvam.vercel.app` *(or `http://localhost:3000` for local testing; share links default to `https://smriti-sarvam.vercel.app`)*
- `SARVAM_API_KEY` (from your Sarvam dashboard)
- `CRON_SECRET` (generate one by running `openssl rand -hex 32`)

### Step 3 — Set up your Supabase database
Run these 3 SQL files **in order** inside the Supabase SQL Editor (or with Supabase CLI):
1. `supabase/migrations/001_smriti_unified.sql`
2. `supabase/migrations/002_v2_upgrades.sql`
3. `supabase/migrations/003_v3_share_and_polish.sql`

Then follow `supabase/STORAGE_SETUP.md` to create the two private buckets (`smriti-media` and `smriti-demo-assets`) and enable **Anonymous Sign-Ins** in Supabase Auth.

### Step 4 — Start the app
```bash
npm run dev
```
Open **http://localhost:3000**. Click **Try Demo Sandbox** to jump straight into a ready-made family with **Dadu**, **Ma**, **Riya**, the **Puri Winter Trip**, **Durga Puja**, **Sunday Lunch**, and a working **Easy Listen Mode** — no password needed!

### Step 5 — (Optional) Re-render the Remotion Demo Video
The rendered video already lives at `public/videos/smriti-demo.mp4`. To rebuild it locally:
```bash
npm --prefix remotion install
npm --prefix remotion run render
```

---

## Clean Repository Map

```text
Smriti/
├── README.md                    # Complete plain-English guide
├── docs/
│   └── architecture.jpg         # System flow diagram
├── landing-page/                # Standalone landing page copy
└── smriti-app/                  # Full Next.js App Router app
    ├── app/                     # Pages (/, /open, /dashboard, /listen, /calendar, /trips, /add, /people, /settings, /memory/[id]/card, /share/[token], /reply/[token]) + API routes
    ├── components/              # Clean modular UI components (desktop/mobile nav, 11-lang switcher, PWA guide, notifications, Easy Listen Mode, QR postcard)
    ├── hooks/                   # Shared 30s voice recorder hook (race-safe Hold/Tap)
    ├── lib/                     # Auth guards, Supabase clients, Sarvam AI adapters, 11-language translations, caching
    ├── public/
    │   ├── icons/               # App home-screen icons
    │   ├── pitch-deck.html      # Interactive 12-slide HTML pitch deck (linked in footer)
    │   ├── sw.js                # Safe offline service worker
    │   └── videos/              # Rendered Remotion demo MP4 + poster image
    ├── remotion/                # Remotion video source project (matching Smriti's real UI)
    ├── scripts/                 # verify-security.ts (26 live JWT checks), check-sarvam-audio.ts, eval-questions.json
    └── supabase/                # Additive SQL migrations (001, 002, 003) + STORAGE_SETUP.md
```

---

## Honest Current Limitations
- Demo Sandbox audio clips are synthesized **`Sample voice`** narrations (clearly labeled), not real family recordings.
- Proportional jump-in timestamps are marked **`estimated`**.
- `Gemma 4` writes neutral scene descriptions only and never guesses people's identities.
- Core end-to-end voice QA focused primarily on `en-IN`, `bn-IN`, and `hi-IN`; the remaining 8 languages have live `mayura:v1` translations and verified native `bulbul:v4-flash` voices.
- Automatic face-embedding clustering is cleanly disabled by default (`ENABLE_FACE_CLUSTERING=false`).

---

## Testing & Verification Commands

```bash
npx tsc --noEmit
npm run lint
npm run build

# Live JWT security suite (requires running server + .env.local)
node --env-file=.env.local --import tsx scripts/verify-security.ts

# Local pronunciation check MP3s (gitignored)
node --env-file=.env.local --import tsx scripts/check-sarvam-audio.ts
```

### Latest Verified Output (`scripts/verify-security.ts` — 26/26 PASS)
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

## Deploying to Vercel
1. Connect your repository (`EgoisticCoder/Smriti_LandingPage`) to Vercel.
2. Add all variables from `.env.example` in Vercel Settings → Environment Variables (`NEXT_PUBLIC_SITE_URL=https://smriti-sarvam.vercel.app`).
3. Add optional daily Vercel Crons using `Authorization: Bearer <CRON_SECRET>`:
   - `POST /api/cron/cleanup` (expired sandboxes & 30-day Trash)
   - `POST /api/cron/notifications` (birthdays, remembrances, unanswered >24h queries, weekly check-ins)
