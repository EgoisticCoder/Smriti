import React from "react";
import {
  AbsoluteFill,
  Audio,
  interpolate,
  Sequence,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

export const SCENE_DURATIONS = {
  intro: 396, // 13.2s
  twoViews: 444, // 14.8s
  multiVoice: 546, // 18.2s
  listen: 540, // 18.0s
  qr: 531, // 17.7s
  calendar: 453, // 15.1s
  outro: 270, // 9.0s
} as const;

export const TOTAL_FRAMES =
  SCENE_DURATIONS.intro +
  SCENE_DURATIONS.twoViews +
  SCENE_DURATIONS.multiVoice +
  SCENE_DURATIONS.listen +
  SCENE_DURATIONS.qr +
  SCENE_DURATIONS.calendar +
  SCENE_DURATIONS.outro; // 3180

const C = {
  ivory: "#F4EFE6",
  card: "#FCF9F3",
  ink: "#151624",
  muted: "#4E4B5C",
  night: "#121324",
  nightDeep: "#0E1126",
  indigo: "#1B1E4B",
  saffron: "#C94B1A",
  orange: "#FF7A2F",
  gold: "#E6BF70",
  green: "#065F46",
};

const SERIF = 'Georgia, "Times New Roman", serif';
const SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

const SceneFade: React.FC<{ duration: number; children: React.ReactNode }> = ({
  duration,
  children,
}) => {
  const frame = useCurrentFrame();
  const fadeIn = interpolate(frame, [0, 18], [0, 1], { extrapolateRight: "clamp" });
  const fadeOut = interpolate(frame, [duration - 16, duration], [1, 0], {
    extrapolateLeft: "clamp",
  });
  return <AbsoluteFill style={{ opacity: Math.min(fadeIn, fadeOut) }}>{children}</AbsoluteFill>;
};

const WaveBars: React.FC<{ color?: string; count?: number; height?: number }> = ({
  color = C.orange,
  count = 20,
  height = 56,
}) => {
  const frame = useCurrentFrame();
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, height }}>
      {Array.from({ length: count }).map((_, i) => {
        const phase = frame * 0.16 + i * 0.65;
        const pct = 0.25 + 0.7 * Math.abs(Math.sin(phase));
        return (
          <div
            key={i}
            style={{
              width: 8,
              height: Math.max(10, Math.round(height * pct)),
              borderRadius: 99,
              background: i % 4 === 0 ? C.gold : color,
              opacity: 0.75 + 0.25 * pct,
            }}
          />
        );
      })}
    </div>
  );
};

// Realistic QR grid pattern (stylized preview matching MemoryCardClient)
const QrPreview: React.FC<{ size?: number }> = ({ size = 180 }) => {
  const pattern = [
    1,1,1,1,1,1,1,0,1,0,1,0,1,0,1,1,1,1,1,1,1,
    1,0,0,0,0,0,1,0,0,1,0,1,0,0,1,0,0,0,0,0,1,
    1,0,1,1,1,0,1,0,1,0,1,1,1,0,1,0,1,1,1,0,1,
    1,0,1,1,1,0,1,0,1,1,0,0,1,0,1,0,1,1,1,0,1,
    1,0,1,1,1,0,1,0,0,1,1,0,0,0,1,0,1,1,1,0,1,
    1,0,0,0,0,0,1,0,1,0,0,1,0,0,1,0,0,0,0,0,1,
    1,1,1,1,1,1,1,0,1,0,1,0,1,0,1,1,1,1,1,1,1,
    0,0,0,0,0,0,0,0,0,1,1,0,1,0,0,0,0,0,0,0,0,
    1,0,1,1,0,1,1,1,0,1,0,1,1,1,0,1,1,0,1,0,1,
    0,1,0,0,1,0,0,0,1,0,1,0,0,1,1,0,0,1,0,1,0,
    1,1,0,1,0,1,1,0,1,1,1,0,1,0,1,1,0,1,1,0,1,
    0,0,1,0,1,0,0,1,0,0,1,1,0,1,0,0,1,0,0,1,0,
    1,0,1,1,1,0,1,0,1,1,0,0,1,0,1,0,1,1,1,0,1,
    0,0,0,0,0,0,0,0,1,0,1,1,0,1,0,0,1,0,1,1,0,
    1,1,1,1,1,1,1,0,0,1,0,1,1,0,1,1,0,1,0,0,1,
    1,0,0,0,0,0,1,0,1,0,1,0,0,1,0,0,1,0,1,1,0,
    1,0,1,1,1,0,1,0,1,1,1,0,1,0,1,1,0,1,1,0,1,
    1,0,1,1,1,0,1,0,0,0,1,1,0,1,0,0,1,0,0,1,1,
    1,0,1,1,1,0,1,0,1,0,0,1,1,0,1,1,0,1,0,0,1,
    1,0,0,0,0,0,1,0,0,1,1,0,0,1,0,0,1,0,1,1,0,
    1,1,1,1,1,1,1,0,1,0,1,1,1,0,1,0,1,1,0,0,1,
  ];
  return (
    <div
      style={{
        width: size,
        height: size,
        padding: 12,
        background: C.ivory,
        borderRadius: 14,
        border: "2px solid rgba(21,22,36,0.2)",
        display: "grid",
        gridTemplateColumns: "repeat(21, 1fr)",
        gap: 1.5,
      }}
    >
      {pattern.map((v, i) => (
        <div
          key={i}
          style={{
            background: v ? C.ink : "transparent",
            borderRadius: 1,
          }}
        />
      ))}
    </div>
  );
};

// ─── SCENE 1: SHOWCASE INTRO ───
const SceneIntro: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const rise = spring({ frame, fps, config: { damping: 16, stiffness: 90 } });
  const y = interpolate(rise, [0, 1], [48, 0]);
  const cardSlide = spring({ frame: Math.max(0, frame - 18), fps, config: { damping: 18 } });

  return (
    <AbsoluteFill
      style={{
        background: C.ivory,
        color: C.ink,
        fontFamily: SANS,
        padding: "76px 96px",
        display: "flex",
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 64,
      }}
    >
      {/* Left Hero Headline matching app/page.tsx */}
      <div style={{ flex: 1.25, transform: `translateY(${y}px)` }}>
        <div
          style={{
            fontFamily: MONO,
            fontSize: 18,
            letterSpacing: "0.18em",
            textTransform: "uppercase",
            color: C.saffron,
            marginBottom: 24,
            display: "flex",
            alignItems: "center",
            gap: 16,
          }}
        >
          <span style={{ width: 42, height: 2, background: C.saffron }} />
          <span>Sarvam Year-End Hackathon · Track 6</span>
        </div>

        <h1
          style={{
            fontFamily: SERIF,
            fontSize: 108,
            lineHeight: 0.94,
            letterSpacing: "-0.03em",
            margin: 0,
            fontWeight: 500,
          }}
        >
          Memories shouldn&apos;t
          <br />
          fade with{" "}
          <span style={{ fontStyle: "italic", color: C.saffron }}>sight.</span>
        </h1>

        <p
          style={{
            fontFamily: SERIF,
            fontStyle: "italic",
            fontSize: 42,
            color: C.muted,
            marginTop: 22,
          }}
        >
          Smriti (স্মৃতি) — Speak once. Hear them forever.
        </p>

        <div style={{ marginTop: 42, display: "flex", gap: 36 }}>
          {[
            { big: "30s", lbl: "Max voice clip" },
            { big: "11", lbl: "Indian languages" },
            { big: "0", lbl: "Made-up answers" },
          ].map((s) => (
            <div key={s.lbl} style={{ borderTop: "2px solid rgba(21,22,36,0.14)", paddingTop: 14 }}>
              <div style={{ fontFamily: SERIF, fontSize: 54, fontWeight: 600, color: C.ink }}>{s.big}</div>
              <div style={{ fontFamily: MONO, fontSize: 14, color: C.muted, textTransform: "uppercase" }}>{s.lbl}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Right Analog Memory Deck matching AnalogMemoryDeck.tsx */}
      <div
        style={{
          flex: 0.9,
          transform: `translateY(${interpolate(cardSlide, [0, 1], [60, 0])}px) rotate(-1.5deg)`,
          opacity: cardSlide,
          background: C.card,
          borderRadius: 16,
          padding: 26,
          border: "1px solid rgba(21,22,36,0.14)",
          boxShadow: "0 42px 88px -28px rgba(21,22,36,0.32)",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", fontFamily: MONO, fontSize: 14, color: C.muted, marginBottom: 14 }}>
          <span>FOLIO 01 / 03</span>
          <span>EN · 2023</span>
        </div>
        <div
          style={{
            height: 300,
            borderRadius: 10,
            background: "linear-gradient(145deg, #1B1E4B 0%, #312B5B 42%, #C94B1A 100%)",
            display: "flex",
            flexDirection: "column",
            justifyContent: "flex-end",
            padding: 28,
            color: "#FAF7F2",
          }}
        >
          <span style={{ fontFamily: MONO, fontSize: 13, color: C.gold }}>KHARAGPUR STATION · HOWRAH EXPRESS</span>
          <span style={{ fontFamily: SERIF, fontSize: 44, marginTop: 6 }}>Puri Winter Trip</span>
        </div>
        <div
          style={{
            marginTop: 20,
            borderRadius: 12,
            background: C.night,
            padding: "20px 24px",
            color: "#FAF7F2",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div>
            <div style={{ fontFamily: MONO, fontSize: 12, color: C.gold }}>DADU, MA &amp; RIYA</div>
            <div style={{ fontSize: 22, fontWeight: 600, marginTop: 4 }}>3 voices on 1 photo</div>
          </div>
          <WaveBars count={12} height={46} />
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ─── SCENE 2: TWO CALM VIEWS ───
const SceneTwoViews: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const left = spring({ frame, fps, config: { damping: 16 } });
  const right = spring({ frame: Math.max(0, frame - 24), fps, config: { damping: 16 } });

  return (
    <AbsoluteFill
      style={{
        background: "#EFE8DA",
        color: C.ink,
        fontFamily: SANS,
        padding: "70px 92px",
        justifyContent: "center",
      }}
    >
      <div style={{ fontFamily: MONO, fontSize: 17, color: C.saffron, letterSpacing: "0.18em", textTransform: "uppercase" }}>
        One Living Album · Two Calm Views
      </div>
      <h2 style={{ fontFamily: SERIF, fontSize: 78, marginTop: 12, marginBottom: 42, lineHeight: 1.0 }}>
        Designed for <span style={{ fontStyle: "italic", color: C.saffron }}>every generation.</span>
      </h2>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 40 }}>
        {/* Family Dashboard Mock */}
        <div
          style={{
            transform: `translateY(${interpolate(left, [0, 1], [50, 0])}px)`,
            opacity: left,
            background: C.card,
            borderRadius: 28,
            border: "1.5px solid rgba(21,22,36,0.14)",
            padding: 36,
            boxShadow: "0 28px 60px -24px rgba(21,22,36,0.22)",
          }}
        >
          <span style={{ display: "inline-block", padding: "8px 18px", borderRadius: 99, background: C.ink, color: C.gold, fontSize: 15, fontWeight: 700, textTransform: "uppercase" }}>
            Family Dashboard
          </span>
          <h3 style={{ fontFamily: SERIF, fontSize: 48, marginTop: 18, marginBottom: 12 }}>Sen Family Archive</h3>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 14, marginTop: 22 }}>
            {[
              { n: "3", l: "Photos" },
              { n: "5", l: "Stories" },
              { n: "4", l: "Members" },
            ].map((x) => (
              <div key={x.l} style={{ background: C.ivory, borderRadius: 16, padding: 18, border: "1px solid rgba(21,22,36,0.08)" }}>
                <div style={{ fontFamily: SERIF, fontSize: 42, fontWeight: 700 }}>{x.n}</div>
                <div style={{ fontSize: 16, color: C.muted }}>{x.l}</div>
              </div>
            ))}
          </div>
          <div style={{ marginTop: 20, padding: "16px 20px", borderRadius: 16, background: "#FFF5ED", border: "1px solid rgba(201,75,26,0.3)", fontSize: 19, color: "#8C310C", fontWeight: 600 }}>
            1 family question waiting · Admin Helpline live
          </div>
          <div style={{ marginTop: 14, fontSize: 19, color: C.muted }}>
            Approve invites, combine voices, print QR postcards &amp; manage birthdays.
          </div>
        </div>

        {/* Easy Listen Mode Mock */}
        <div
          style={{
            transform: `translateY(${interpolate(right, [0, 1], [50, 0])}px)`,
            opacity: right,
            background: C.nightDeep,
            color: "#FFFFFF",
            borderRadius: 28,
            border: "3px solid rgba(230,191,112,0.45)",
            padding: 36,
            boxShadow: "0 28px 70px -24px rgba(10,12,26,0.55)",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ display: "inline-block", padding: "8px 18px", borderRadius: 99, background: C.orange, color: C.nightDeep, fontSize: 15, fontWeight: 800, textTransform: "uppercase" }}>
              Easy Listen Mode
            </span>
            <span style={{ border: "2px solid #fff", borderRadius: 10, padding: "6px 14px", fontSize: 18, fontWeight: 800 }}>
              A+
            </span>
          </div>
          <h3 style={{ fontFamily: SERIF, fontSize: 48, marginTop: 18, marginBottom: 14 }}>Zero clutter. Giant buttons.</h3>
          <div style={{ background: C.orange, color: C.nightDeep, borderRadius: 22, padding: "36px 24px", textAlign: "center", fontSize: 34, fontWeight: 800, marginTop: 16 }}>
            ASK · Tap or Hold
          </div>
          <div style={{ display: "flex", gap: 12, marginTop: 20 }}>
            <div style={{ flex: 1, background: "#fff", color: C.nightDeep, borderRadius: 14, padding: 14, textAlign: "center", fontSize: 19, fontWeight: 700 }}>Today&apos;s Memory</div>
            <div style={{ flex: 1, background: C.green, color: "#fff", borderRadius: 14, padding: 14, textAlign: "center", fontSize: 19, fontWeight: 700 }}>Call Ma</div>
          </div>
          <div style={{ marginTop: 16, fontSize: 19, color: "#D4CEE3" }}>
            11 Indian languages · High contrast · Spacebar &amp; Esc keys.
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ─── SCENE 3: 3 VOICES, 1 PHOTO + FOLLOW-UP QUESTION ───
const SceneMultiVoice: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const cards = [
    { who: "Dadu (Subir)", badge: "In Loving Memory · Sample voice", quote: "“We stopped at Kharagpur station at midnight for hot ginger chai in clay cups.”", delay: 12 },
    { who: "Ma (Ananya)", badge: "Contributor · Sample voice", quote: "“Baba swore tea tasted sweeter near the bookstall. We nearly dropped the muri laughing!”", delay: 64 },
    { who: "Riya (Granddaughter)", badge: "Contributor · Sample voice", quote: "“From the window seat, platform four glowed orange in the fog.”", delay: 118 },
  ];

  const followIn = spring({ frame: Math.max(0, frame - 270), fps, config: { damping: 16 } });

  return (
    <AbsoluteFill
      style={{
        background: "linear-gradient(155deg, #1B1E4B 0%, #121436 65%, #0B0D1F 100%)",
        color: "#FAF7F2",
        fontFamily: SANS,
        padding: "64px 88px",
        justifyContent: "space-between",
      }}
    >
      <div>
        <div style={{ fontFamily: MONO, fontSize: 16, color: C.gold, letterSpacing: "0.18em", textTransform: "uppercase" }}>
          Multi-Perspective Oral History
        </div>
        <h2 style={{ fontFamily: SERIF, fontSize: 72, marginTop: 8, lineHeight: 1.02 }}>
          3 voices on 1 photo. <span style={{ fontStyle: "italic", color: C.orange }}>Never overwritten.</span>
        </h2>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "0.95fr 1.25fr", gap: 38, alignItems: "center" }}>
        {/* Photo frame */}
        <div style={{ background: C.card, padding: 18, borderRadius: 20, color: C.ink, boxShadow: "0 30px 70px -20px rgba(0,0,0,0.55)" }}>
          <div
            style={{
              height: 360,
              borderRadius: 12,
              background: "linear-gradient(160deg, #272B5E 0%, #8A3F2B 60%, #E56A32 100%)",
              padding: 26,
              display: "flex",
              flexDirection: "column",
              justifyContent: "flex-end",
              color: "#fff",
            }}
          >
            <span style={{ fontFamily: MONO, fontSize: 13, color: C.gold }}>DECEMBER 2023</span>
            <span style={{ fontFamily: SERIF, fontSize: 48 }}>Puri Trip · Howrah Express</span>
          </div>
          <div style={{ marginTop: 14, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: 19, fontWeight: 700 }}>3 linked recordings</span>
            <span style={{ background: C.ink, color: C.gold, padding: "8px 16px", borderRadius: 99, fontSize: 15, fontWeight: 700 }}>
              Combine 3 Stories
            </span>
          </div>
        </div>

        {/* 3 Voice Cards */}
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {cards.map((c) => {
            const sp = spring({ frame: Math.max(0, frame - c.delay), fps, config: { damping: 16 } });
            return (
              <div
                key={c.who}
                style={{
                  transform: `translateX(${interpolate(sp, [0, 1], [60, 0])}px)`,
                  opacity: sp,
                  background: "rgba(255,255,255,0.07)",
                  border: "1px solid rgba(255,255,255,0.18)",
                  borderRadius: 18,
                  padding: "18px 24px",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontSize: 22, fontWeight: 700, color: "#fff" }}>{c.who}</span>
                  <span style={{ fontSize: 13, fontWeight: 700, color: C.gold, textTransform: "uppercase" }}>{c.badge}</span>
                </div>
                <p style={{ fontSize: 20, color: "#E2DEF0", marginTop: 8, lineHeight: 1.4 }}>{c.quote}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Follow-Up Question Banner */}
      <div
        style={{
          transform: `translateY(${interpolate(followIn, [0, 1], [40, 0])}px)`,
          opacity: followIn,
          background: "#FFFBF0",
          color: C.ink,
          borderRadius: 22,
          border: `3px solid ${C.gold}`,
          padding: "20px 30px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 24,
        }}
      >
        <div>
          <div style={{ fontFamily: MONO, fontSize: 13, color: "#8A6200", fontWeight: 700 }}>
            1 GENTLE FOLLOW-UP QUESTION (BLANK-MIC FIX)
          </div>
          <div style={{ fontFamily: SERIF, fontSize: 32, marginTop: 4 }}>
            &ldquo;Who packed the two steel tiffin boxes for the Howrah Express?&rdquo;
          </div>
        </div>
        <div style={{ background: C.saffron, color: "#fff", borderRadius: 99, padding: "14px 28px", fontSize: 20, fontWeight: 700, flexShrink: 0 }}>
          Record Reply
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ─── SCENE 4: EASY LISTEN MODE LIVE ASK ───
const SceneListen: React.FC = () => {
  const frame = useCurrentFrame();
  const isTranslated = frame > 290;
  const answerIn = interpolate(frame, [95, 130], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <AbsoluteFill
      style={{
        background: C.nightDeep,
        color: "#fff",
        fontFamily: SANS,
        padding: "60px 92px",
        display: "flex",
        flexDirection: "row",
        alignItems: "center",
        gap: 72,
      }}
    >
      {/* Left Narration Copy */}
      <div style={{ flex: 1 }}>
        <div style={{ fontFamily: MONO, fontSize: 16, color: C.gold, letterSpacing: "0.18em", textTransform: "uppercase" }}>
          Concise Jump-In Recall
        </div>
        <h2 style={{ fontFamily: SERIF, fontSize: 74, lineHeight: 1.02, marginTop: 14 }}>
          Ask naturally. <span style={{ fontStyle: "italic", color: C.orange }}>Jump straight to that moment.</span>
        </h2>
        <p style={{ fontSize: 24, color: "#D4CEE3", lineHeight: 1.5, marginTop: 22 }}>
          Never retells the entire recording. Seeks 0.6s early so the first syllable is never clipped, marks estimated timestamps clearly, and switches live across all 11 Indian languages.
        </p>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 32 }}>
          {["English", "বাংলা", "हिन्दी", "ગુજરાતી", "ಕನ್ನಡ", "മലയാളം", "मराठी", "ଓଡ଼ିଆ", "ਪੰਜਾਬੀ", "தமிழ்", "తెలుగు"].map((l) => (
            <span
              key={l}
              style={{
                padding: "8px 16px",
                borderRadius: 99,
                fontSize: 18,
                fontWeight: 600,
                background: l === "বাংলা" && isTranslated ? C.orange : "rgba(255,255,255,0.09)",
                color: l === "বাংলা" && isTranslated ? C.nightDeep : "#fff",
                border: "1px solid rgba(255,255,255,0.22)",
              }}
            >
              {l}
            </span>
          ))}
        </div>
      </div>

      {/* Right Realistic /listen Phone Frame */}
      <div
        style={{
          width: 470,
          background: C.nightDeep,
          border: "4px solid rgba(255,255,255,0.26)",
          borderRadius: 42,
          overflow: "hidden",
          boxShadow: "0 40px 100px rgba(0,0,0,0.65)",
        }}
      >
        {/* Opaque Sticky Header */}
        <div style={{ background: C.nightDeep, borderBottom: "2px solid rgba(255,255,255,0.18)", padding: "18px 22px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span style={{ border: "2px solid rgba(255,255,255,0.35)", borderRadius: 10, padding: "6px 12px", fontSize: 15, fontWeight: 700 }}>← Dashboard</span>
          <div style={{ display: "flex", gap: 8 }}>
            <span style={{ background: !isTranslated ? C.orange : "transparent", color: !isTranslated ? C.nightDeep : "#fff", border: `2px solid ${C.orange}`, borderRadius: 8, padding: "4px 10px", fontSize: 14, fontWeight: 800 }}>EN</span>
            <span style={{ background: isTranslated ? C.orange : "transparent", color: isTranslated ? C.nightDeep : "#fff", border: `2px solid ${C.orange}`, borderRadius: 8, padding: "4px 10px", fontSize: 14, fontWeight: 800 }}>BN</span>
            <span style={{ border: "2px solid rgba(255,255,255,0.35)", borderRadius: 8, padding: "4px 10px", fontSize: 14, fontWeight: 800 }}>A+</span>
          </div>
        </div>

        <div style={{ padding: 24, display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 15, color: "#D4CEE3" }}>
            <span>Tap to start · tap to stop</span>
            <span style={{ border: "2px solid rgba(255,255,255,0.4)", borderRadius: 8, padding: "4px 10px", fontWeight: 700, color: "#fff" }}>Switch to Hold</span>
          </div>

          <div style={{ background: C.orange, color: C.nightDeep, borderRadius: 24, padding: "26px 20px", textAlign: "center", fontSize: 30, fontWeight: 800 }}>
            {frame < 95 ? "Listening… “Howrah Express chai”" : "ASK"}
          </div>

          <div style={{ opacity: answerIn, background: "#171B3A", border: "2px solid rgba(255,255,255,0.25)", borderRadius: 24, padding: 20 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <span style={{ background: C.orange, color: C.nightDeep, padding: "5px 12px", borderRadius: 8, fontSize: 13, fontWeight: 800, textTransform: "uppercase" }}>
                {isTranslated ? "Translated voice" : "Sample voice"}
              </span>
              <span style={{ fontSize: 13, color: C.gold, fontWeight: 700 }}>
                Jump 0:05 (estimated)
              </span>
            </div>
            <div style={{ fontSize: 22, fontWeight: 700 }}>Dadu (Subir)</div>
            <p style={{ fontSize: 18, color: "#E6E4F2", lineHeight: 1.45, marginTop: 8 }}>
              {isTranslated
                ? "খড়্গপুর স্টেশনে মধ্যরাতে মাটির ভাঁড়ে গরম আদা চা খাওয়ার জন্য থেমেছিলাম।"
                : "“Stopped at Kharagpur station at midnight for hot ginger chai in clay cups.”"}
            </p>
            <div style={{ marginTop: 14, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <WaveBars count={11} height={32} />
              <span style={{ fontSize: 14, color: "#D4CEE3", textDecoration: "underline" }}>Show full text</span>
            </div>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ─── SCENE 5: PRINTABLE QR POSTCARD ───
const SceneQr: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const cardSpring = spring({ frame, fps, config: { damping: 16 } });
  const revokeIn = interpolate(frame, [300, 340], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <AbsoluteFill
      style={{
        background: C.ivory,
        color: C.ink,
        fontFamily: SANS,
        padding: "64px 92px",
        display: "flex",
        flexDirection: "row",
        alignItems: "center",
        gap: 68,
      }}
    >
      {/* Left Printable A5 Postcard */}
      <div
        style={{
          width: 520,
          transform: `scale(${interpolate(cardSpring, [0, 1], [0.9, 1])}) rotate(-1.5deg)`,
          background: C.card,
          borderRadius: 22,
          border: "2px solid rgba(21,22,36,0.18)",
          padding: 32,
          boxShadow: "0 38px 80px -28px rgba(21,22,36,0.34)",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", fontFamily: MONO, fontSize: 14, color: C.muted, marginBottom: 14 }}>
          <span>SEN FAMILY ARCHIVE</span>
          <span>DECEMBER 2023</span>
        </div>
        <div style={{ height: 220, borderRadius: 12, background: "linear-gradient(135deg, #1B1E4B 0%, #C94B1A 100%)", padding: 22, display: "flex", alignItems: "flex-end", color: "#fff" }}>
          <span style={{ fontFamily: SERIF, fontSize: 38 }}>Puri Trip</span>
        </div>
        <p style={{ fontFamily: SERIF, fontStyle: "italic", fontSize: 32, lineHeight: 1.25, marginTop: 20, color: C.ink }}>
          &ldquo;Never sleep through Kharagpur on the Howrah Express.&rdquo;
        </p>
        <div style={{ fontSize: 16, fontWeight: 700, color: C.saffron, marginTop: 8 }}>— DADU (SUBIR) · SAMPLE VOICE</div>

        <div style={{ marginTop: 24, paddingTop: 20, borderTop: "1.5px solid rgba(21,22,36,0.14)", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 20 }}>
          <div>
            <div style={{ fontSize: 20, fontWeight: 800, textTransform: "uppercase" }}>Scan to listen</div>
            <div style={{ fontSize: 16, color: C.muted, marginTop: 4 }}>No login · No invite code · A5 print ready</div>
          </div>
          <QrPreview size={156} />
        </div>
      </div>

      {/* Right Value Explanation */}
      <div style={{ flex: 1 }}>
        <div style={{ fontFamily: MONO, fontSize: 16, color: C.saffron, letterSpacing: "0.18em", textTransform: "uppercase" }}>
          Printable QR Memory Postcards
        </div>
        <h2 style={{ fontFamily: SERIF, fontSize: 70, lineHeight: 1.03, marginTop: 12 }}>
          Point a camera. <span style={{ fontStyle: "italic", color: C.saffron }}>Hear one memory.</span>
        </h2>

        <div style={{ display: "flex", flexDirection: "column", gap: 20, marginTop: 30 }}>
          <div style={{ background: "#fff", borderRadius: 20, padding: "22px 26px", border: "1px solid rgba(21,22,36,0.12)" }}>
            <div style={{ fontSize: 22, fontWeight: 700, color: C.ink }}>Zero-friction access for elders</div>
            <p style={{ fontSize: 20, color: C.muted, marginTop: 6, lineHeight: 1.45 }}>
              Stick a postcard on the fridge or behind a framed photo — grandparents scan with a regular camera and listen immediately.
            </p>
          </div>
          <div style={{ background: "#fff", borderRadius: 20, padding: "22px 26px", border: "1px solid rgba(21,22,36,0.12)" }}>
            <div style={{ fontSize: 22, fontWeight: 700, color: C.ink }}>Gift 1 memory without opening the vault</div>
            <p style={{ fontSize: 20, color: C.muted, marginTop: 6, lineHeight: 1.45 }}>
              Guests see only that single confirmed story — never other albums, phone numbers, or timeline entries.
            </p>
          </div>
          <div style={{ opacity: revokeIn, background: "#FEF2F2", borderRadius: 20, padding: "18px 26px", border: "2px solid #FCA5A5", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: 21, fontWeight: 700, color: "#991B1B" }}>One-tap Revoke QR Link</span>
            <span style={{ fontFamily: MONO, fontSize: 16, fontWeight: 700, color: "#fff", background: "#991B1B", padding: "6px 14px", borderRadius: 99 }}>410 GONE</span>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ─── SCENE 6: IN LOVING MEMORY & SECURITY ───
const SceneCalendar: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s1 = spring({ frame, fps, config: { damping: 16 } });

  return (
    <AbsoluteFill
      style={{
        background: "#EFE8DA",
        color: C.ink,
        fontFamily: SANS,
        padding: "70px 92px",
        justifyContent: "center",
        gap: 36,
      }}
    >
      <div>
        <div style={{ fontFamily: MONO, fontSize: 16, color: C.saffron, letterSpacing: "0.18em", textTransform: "uppercase" }}>
          Care, Dignity &amp; Hardened Security
        </div>
        <h2 style={{ fontFamily: SERIF, fontSize: 74, lineHeight: 1.02, marginTop: 10 }}>
          Built like an heirloom, <span style={{ fontStyle: "italic", color: C.saffron }}>not a chatbot.</span>
        </h2>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 28, opacity: s1, transform: `translateY(${interpolate(s1, [0, 1], [40, 0])}px)` }}>
        <div style={{ background: "#FFFBF0", border: `2px solid ${C.gold}`, borderRadius: 24, padding: 30 }}>
          <span style={{ fontFamily: MONO, fontSize: 13, color: "#8A6200", fontWeight: 700 }}>★ IN LOVING MEMORY</span>
          <h3 style={{ fontFamily: SERIF, fontSize: 38, marginTop: 12 }}>Dadu&apos;s birthday in 3 days</h3>
          <p style={{ fontSize: 20, color: C.muted, marginTop: 10, lineHeight: 1.45 }}>
            Gentle remembrance mode automatically hides all Call / tel: buttons and call topics.
          </p>
        </div>

        <div style={{ background: "#fff", border: "1.5px solid rgba(21,22,36,0.12)", borderRadius: 24, padding: 30 }}>
          <span style={{ fontFamily: MONO, fontSize: 13, color: C.green, fontWeight: 700 }}>FAMILY HELPLINE &amp; ALERTS</span>
          <h3 style={{ fontFamily: SERIF, fontSize: 38, marginTop: 12 }}>One-tap help &amp; calls</h3>
          <p style={{ fontSize: 20, color: C.muted, marginTop: 10, lineHeight: 1.45 }}>
            Living relatives keep &ldquo;Ask Ma next time&rdquo; topics, admin helpline alerts, and PWA reminders.
          </p>
        </div>

        <div style={{ background: C.night, color: "#fff", borderRadius: 24, padding: 30 }}>
          <span style={{ fontFamily: MONO, fontSize: 13, color: C.gold, fontWeight: 700 }}>VERIFIED LIVE</span>
          <h3 style={{ fontFamily: SERIF, fontSize: 48, marginTop: 12, color: C.orange }}>26 / 26 PASS</h3>
          <p style={{ fontSize: 20, color: "#D4CEE3", marginTop: 10, lineHeight: 1.45 }}>
            Cross-family isolation, listener 403 guards, secret tables locked, 410 Gone replay &amp; revoke checks.
          </p>
        </div>
      </div>

      <div style={{ background: "#fff", borderRadius: 20, padding: "20px 28px", border: "1px solid rgba(21,22,36,0.12)", display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 21 }}>
        <span><strong>Zero voice cloning</strong> · <strong>No guessing</strong> · <strong>On-device location strip</strong> · <strong>30-day Trash</strong></span>
        <span style={{ color: C.saffron, fontWeight: 700 }}>Full ZIP Export</span>
      </div>
    </AbsoluteFill>
  );
};

// ─── SCENE 7: CLOSING CTA ───
const SceneOutro: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sp = spring({ frame, fps, config: { damping: 16 } });

  return (
    <AbsoluteFill
      style={{
        background: "linear-gradient(155deg, #1B1E4B 0%, #121436 60%, #0A0B1A 100%)",
        color: "#FAF7F2",
        fontFamily: SANS,
        alignItems: "center",
        justifyContent: "center",
        textAlign: "center",
        padding: 80,
      }}
    >
      <div style={{ transform: `scale(${interpolate(sp, [0, 1], [0.92, 1])})`, opacity: sp }}>
        <div style={{ fontFamily: MONO, fontSize: 18, color: C.gold, letterSpacing: "0.2em", textTransform: "uppercase" }}>
          Smriti (স্মৃতি) · Track 6: Call Family More
        </div>
        <h1 style={{ fontFamily: SERIF, fontSize: 108, lineHeight: 0.98, marginTop: 22 }}>
          Speak once.
          <br />
          Hear them <span style={{ fontStyle: "italic", color: C.orange }}>forever.</span>
        </h1>
        <div style={{ display: "flex", justifyContent: "center", marginTop: 40 }}>
          <WaveBars count={22} height={60} />
        </div>
        <div
          style={{
            marginTop: 42,
            display: "inline-block",
            background: C.saffron,
            color: "#fff",
            borderRadius: 999,
            padding: "20px 44px",
            fontSize: 32,
            fontWeight: 700,
          }}
        >
          smriti-sarvam.vercel.app
        </div>
      </div>
    </AbsoluteFill>
  );
};

export const SmritiShowcase: React.FC = () => {
  let cursor = 0;
  const s1 = cursor; cursor += SCENE_DURATIONS.intro;
  const s2 = cursor; cursor += SCENE_DURATIONS.twoViews;
  const s3 = cursor; cursor += SCENE_DURATIONS.multiVoice;
  const s4 = cursor; cursor += SCENE_DURATIONS.listen;
  const s5 = cursor; cursor += SCENE_DURATIONS.qr;
  const s6 = cursor; cursor += SCENE_DURATIONS.calendar;
  const s7 = cursor;

  return (
    <AbsoluteFill style={{ background: C.night }}>
      <Sequence from={s1} durationInFrames={SCENE_DURATIONS.intro}>
        <SceneFade duration={SCENE_DURATIONS.intro}>
          <Audio src={staticFile("vo/scene1-intro.mp3")} />
          <SceneIntro />
        </SceneFade>
      </Sequence>

      <Sequence from={s2} durationInFrames={SCENE_DURATIONS.twoViews}>
        <SceneFade duration={SCENE_DURATIONS.twoViews}>
          <Audio src={staticFile("vo/scene2-twoviews.mp3")} />
          <SceneTwoViews />
        </SceneFade>
      </Sequence>

      <Sequence from={s3} durationInFrames={SCENE_DURATIONS.multiVoice}>
        <SceneFade duration={SCENE_DURATIONS.multiVoice}>
          <Audio src={staticFile("vo/scene3-multivoice.mp3")} />
          <SceneMultiVoice />
        </SceneFade>
      </Sequence>

      <Sequence from={s4} durationInFrames={SCENE_DURATIONS.listen}>
        <SceneFade duration={SCENE_DURATIONS.listen}>
          <Audio src={staticFile("vo/scene4-listen.mp3")} />
          <SceneListen />
        </SceneFade>
      </Sequence>

      <Sequence from={s5} durationInFrames={SCENE_DURATIONS.qr}>
        <SceneFade duration={SCENE_DURATIONS.qr}>
          <Audio src={staticFile("vo/scene5-qr.mp3")} />
          <SceneQr />
        </SceneFade>
      </Sequence>

      <Sequence from={s6} durationInFrames={SCENE_DURATIONS.calendar}>
        <SceneFade duration={SCENE_DURATIONS.calendar}>
          <Audio src={staticFile("vo/scene6-calendar.mp3")} />
          <SceneCalendar />
        </SceneFade>
      </Sequence>

      <Sequence from={s7} durationInFrames={SCENE_DURATIONS.outro}>
        <SceneFade duration={SCENE_DURATIONS.outro}>
          <Audio src={staticFile("vo/scene7-outro.mp3")} />
          <SceneOutro />
        </SceneFade>
      </Sequence>
    </AbsoluteFill>
  );
};
