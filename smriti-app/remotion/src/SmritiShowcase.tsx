import React from "react";
import {
  AbsoluteFill,
  Audio,
  Img,
  interpolate,
  Sequence,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

export const SCENE_DURATIONS = {
  intro: 470,       // 0:00.0 - 0:15.7 (14.88s vo)
  views: 500,       // 0:15.7 - 0:32.3 (15.89s vo)
  voiceguide: 542,  // 0:32.3 - 0:50.4 (17.30s vo)
  multivoice: 507,  // 0:50.4 - 1:07.3 (16.13s vo)
  listen: 592,      // 1:07.3 - 1:27.0 (18.96s vo)
  qr: 538,          // 1:27.0 - 1:45.0 (17.16s vo)
  alerts: 615,      // 1:45.0 - 2:05.5 (19.75s vo)
  outro: 456,       // 2:05.5 - 2:20.7 (14.47s vo)
} as const;

export const TOTAL_FRAMES =
  SCENE_DURATIONS.intro +
  SCENE_DURATIONS.views +
  SCENE_DURATIONS.voiceguide +
  SCENE_DURATIONS.multivoice +
  SCENE_DURATIONS.listen +
  SCENE_DURATIONS.qr +
  SCENE_DURATIONS.alerts +
  SCENE_DURATIONS.outro; // 4220

const C = {
  ivory: "#F4EFE6",
  paper: "#FCF9F3",
  ink: "#151624",
  muted: "#4E4B5C",
  night: "#121324",
  nightDeep: "#0E1126",
  indigo: "#1B1E4B",
  saffron: "#C94B1A",
  orange: "#FF7A2F",
  gold: "#E6BF70",
  green: "#065F46",
  emerald: "#10B981",
  seniorBg: "#244237",
};

const SERIF = 'Georgia, "Times New Roman", serif';
const SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

const SceneFade: React.FC<{ duration: number; children: React.ReactNode }> = ({
  duration,
  children,
}) => {
  const frame = useCurrentFrame();
  const fadeIn = interpolate(frame, [0, 14], [0, 1], { extrapolateRight: "clamp" });
  const fadeOut = interpolate(frame, [duration - 14, duration], [1, 0], {
    extrapolateLeft: "clamp",
  });
  return <AbsoluteFill style={{ opacity: Math.min(fadeIn, fadeOut) }}>{children}</AbsoluteFill>;
};

const TopPillNav: React.FC<{ dark?: boolean; active?: string }> = ({ dark = false, active = "Home" }) => {
  const items = ["Welcome", "Dashboard", "Calendar", "Trips", "People", "Senior"];
  return (
    <div
      style={{
        position: "absolute",
        top: 32,
        left: "50%",
        transform: "translateX(-50%)",
        display: "flex",
        alignItems: "center",
        gap: 20,
        padding: "12px 26px",
        borderRadius: 999,
        background: dark ? "rgba(18,19,36,0.88)" : "rgba(252,249,243,0.92)",
        border: dark ? "1px solid rgba(255,255,255,0.18)" : "1px solid rgba(21,22,36,0.12)",
        boxShadow: "0 16px 40px -18px rgba(12,13,24,0.35)",
        fontFamily: SANS,
        zIndex: 20,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginRight: 10 }}>
        <Img
          src={staticFile("brand/smriti-mark.png")}
          style={{ width: 34, height: 34, borderRadius: 999, objectFit: "cover", background: "#F8F5EF" }}
        />
        <span style={{ fontFamily: SERIF, fontSize: 22, fontWeight: 700, color: dark ? "#fff" : C.ink }}>
          Smriti
        </span>
      </div>
      {items.map((it) => {
        const isAct = it === active;
        return (
          <span
            key={it}
            style={{
              padding: "6px 14px",
              borderRadius: 999,
              fontSize: 15,
              fontWeight: 600,
              background: isAct ? (dark ? "#fff" : C.ink) : "transparent",
              color: isAct ? (dark ? C.ink : "#fff") : dark ? "rgba(255,255,255,0.78)" : C.muted,
            }}
          >
            {it}
          </span>
        );
      })}
      <span
        style={{
          marginLeft: 10,
          padding: "6px 14px",
          borderRadius: 999,
          background: C.saffron,
          color: "#fff",
          fontSize: 14,
          fontWeight: 700,
        }}
      >
        11 Langs
      </span>
    </div>
  );
};

const FooterBar: React.FC<{ step: string; dark?: boolean }> = ({ step, dark = false }) => (
  <div
    style={{
      position: "absolute",
      bottom: 28,
      left: 72,
      right: 72,
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      fontFamily: MONO,
      fontSize: 15,
      letterSpacing: "0.14em",
      textTransform: "uppercase",
      color: dark ? "rgba(230,191,112,0.8)" : "rgba(21,22,36,0.5)",
    }}
  >
    <span>{step}</span>
    <span>smriti-sarvam.vercel.app</span>
  </div>
);

const WaveBars: React.FC<{ color?: string; count?: number; height?: number; active?: boolean }> = ({
  color = C.orange,
  count = 20,
  height = 54,
  active = true,
}) => {
  const frame = useCurrentFrame();
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 7, height }}>
      {Array.from({ length: count }).map((_, i) => {
        const pct = active ? 0.25 + 0.72 * Math.abs(Math.sin(frame * 0.16 + i * 0.65)) : 0.25;
        return (
          <div
            key={i}
            style={{
              width: 7,
              height: Math.max(8, Math.round(height * pct)),
              borderRadius: 99,
              background: i % 4 === 0 ? C.gold : color,
            }}
          />
        );
      })}
    </div>
  );
};

const QrGrid: React.FC<{ size?: number; revoked?: boolean }> = ({ size = 210, revoked = false }) => {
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
    <div style={{ position: "relative", width: size, height: size }}>
      <div
        style={{
          width: size,
          height: size,
          padding: 12,
          borderRadius: 18,
          background: "#fff",
          border: `3px solid ${revoked ? "#DC2626" : C.ink}`,
          display: "grid",
          gridTemplateColumns: "repeat(21, 1fr)",
          gap: 1.5,
          opacity: revoked ? 0.28 : 1,
        }}
      >
        {pattern.map((v, i) => (
          <div key={i} style={{ background: v ? C.ink : "transparent", borderRadius: 1 }} />
        ))}
      </div>
      {revoked ? (
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <span
            style={{
              background: "#B91C1C",
              color: "#fff",
              fontFamily: MONO,
              fontSize: 18,
              fontWeight: 800,
              padding: "10px 18px",
              borderRadius: 12,
              transform: "rotate(-10deg)",
            }}
          >
            410 GONE
          </span>
        </div>
      ) : null}
    </div>
  );
};

// ─── 1. HERO INTRO WITH REAL LOGO & LIQUID-GLASS STAGE ───
const Scene1Intro: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const rise = spring({ frame, fps, config: { damping: 16, stiffness: 88 } });
  const stage = spring({ frame: Math.max(0, frame - 16), fps, config: { damping: 16 } });
  const ripple = (frame % 75) / 75;

  return (
    <AbsoluteFill style={{ background: C.ivory, color: C.ink, fontFamily: SANS }}>
      <TopPillNav active="Welcome" />
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          height: "100%",
          padding: "110px 96px 80px",
          gap: 64,
        }}
      >
        <div style={{ flex: 1, transform: `translateY(${interpolate(rise, [0, 1], [40, 0])}px)` }}>
          <div style={{ display: "flex", alignItems: "center", gap: 18, marginBottom: 24 }}>
            <div style={{ position: "relative", width: 84, height: 84 }}>
              <div
                style={{
                  position: "absolute",
                  inset: -12 * ripple,
                  borderRadius: 999,
                  border: `2.5px solid rgba(201,75,26,${1 - ripple})`,
                }}
              />
              <Img
                src={staticFile("brand/smriti-mark.png")}
                style={{
                  width: 84,
                  height: 84,
                  borderRadius: 999,
                  objectFit: "cover",
                  background: "#F8F5EF",
                  border: "2px solid rgba(230,191,112,0.85)",
                }}
              />
            </div>
            <div>
              <div style={{ fontFamily: MONO, fontSize: 16, letterSpacing: "0.18em", color: C.saffron, fontWeight: 700 }}>
                SARVAM YEAR-END HACKATHON · TRACK 6
              </div>
              <div style={{ fontSize: 22, color: C.muted, marginTop: 4 }}>Smriti (স্মৃতি) · v5</div>
            </div>
          </div>

          <h1 style={{ fontFamily: SERIF, fontSize: 92, lineHeight: 0.94, letterSpacing: "-0.04em", margin: 0 }}>
            Memories should never fade with <span style={{ color: C.saffron, fontStyle: "italic" }}>sight.</span>
          </h1>
          <p style={{ fontFamily: SERIF, fontStyle: "italic", fontSize: 38, color: C.saffron, marginTop: 22 }}>
            Speak once. Hear them forever.
          </p>
          <div style={{ display: "flex", gap: 38, marginTop: 36, borderTop: "1.5px solid rgba(21,22,36,0.14)", paddingTop: 22 }}>
            {[
              { n: "30s", l: "Max voice clip" },
              { n: "11", l: "Indian languages" },
              { n: "0", l: "Made-up answers" },
            ].map((s) => (
              <div key={s.l}>
                <div style={{ fontFamily: SERIF, fontSize: 48, fontWeight: 700, lineHeight: 1 }}>{s.n}</div>
                <div style={{ fontFamily: MONO, fontSize: 13, color: C.muted, marginTop: 6 }}>{s.l}</div>
              </div>
            ))}
          </div>
        </div>

        <div
          style={{
            width: 580,
            borderRadius: 34,
            padding: 28,
            background: `linear-gradient(155deg, ${C.indigo}, ${C.night})`,
            color: "#fff",
            boxShadow: "0 42px 88px -28px rgba(12,13,24,0.65)",
            transform: `translateY(${interpolate(stage, [0, 1], [60, 0])}px) scale(${interpolate(stage, [0, 1], [0.95, 1])})`,
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", fontFamily: MONO, fontSize: 14, color: C.gold, marginBottom: 18 }}>
            <span>THE FAMILY ARCHIVE</span>
            <span>● LIVE PREVIEW</span>
          </div>
          <div
            style={{
              height: 290,
              borderRadius: 22,
              background: "linear-gradient(135deg, #9A4A2E 0%, #3E2A47 55%, #191B38 100%)",
              padding: 26,
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
            }}
          >
            <div style={{ fontFamily: MONO, fontSize: 14, color: "rgba(255,255,255,0.8)" }}>
              DEC 18, 2023 · PURI WINTER TRIP
            </div>
            <div>
              <div style={{ fontFamily: MONO, fontSize: 14, color: C.gold }}>DADU · 3 VOICES</div>
              <div style={{ fontFamily: SERIF, fontSize: 44, lineHeight: 1.02, marginTop: 6 }}>
                The Puri winter train
              </div>
            </div>
          </div>
          <div
            style={{
              marginTop: 20,
              padding: 18,
              borderRadius: 18,
              background: "rgba(255,255,255,0.08)",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <WaveBars color={C.orange} count={18} height={44} />
            <span style={{ fontFamily: MONO, fontSize: 14, color: C.gold }}>EN · BN · HI +8</span>
          </div>
        </div>
      </div>
      <FooterBar step="01 / 08 · Showcase Intro" />
    </AbsoluteFill>
  );
};

// ─── 2. THREE CALM VIEWS ───
const Scene2Views: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const cards = [
    {
      tag: "ADMINS & FAMILY",
      title: "Family Dashboard",
      desc: "Rename family & members, approve joins, combine voices, helpline & WhatsApp invite cards.",
      bg: C.paper,
      fg: C.ink,
      accent: C.saffron,
    },
    {
      tag: "VOICE Q&A",
      title: "Easy Listen Mode",
      desc: "High-contrast mic, jump-in snippet playback, Spacebar talking & A+ text across 11 languages.",
      bg: C.night,
      fg: "#fff",
      accent: C.orange,
    },
    {
      tag: "ZERO NAVIGATION",
      title: "Senior Mode",
      desc: "No menus, no tabs, no clutter. One giant Speak & Ask button, Today's Memory & Call Helper.",
      bg: C.seniorBg,
      fg: "#F5F7F2",
      accent: C.gold,
    },
  ];
  return (
    <AbsoluteFill style={{ background: C.ivory, color: C.ink, fontFamily: SANS }}>
      <TopPillNav active="Dashboard" />
      <div style={{ padding: "126px 88px 80px" }}>
        <div style={{ fontFamily: MONO, fontSize: 16, letterSpacing: "0.18em", color: C.saffron, fontWeight: 700 }}>
          BUILT FOR EVERY GENERATION
        </div>
        <h2 style={{ fontFamily: SERIF, fontSize: 72, lineHeight: 1.0, margin: "12px 0 42px" }}>
          Three calm views. <span style={{ color: C.saffron, fontStyle: "italic" }}>One living album.</span>
        </h2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 28 }}>
          {cards.map((c, idx) => {
            const p = spring({ frame: Math.max(0, frame - idx * 24), fps, config: { damping: 16 } });
            return (
              <div
                key={c.title}
                style={{
                  borderRadius: 30,
                  padding: 40,
                  height: 450,
                  background: c.bg,
                  color: c.fg,
                  border: "1.5px solid rgba(21,22,36,0.12)",
                  boxShadow: "0 28px 60px -28px rgba(12,13,24,0.35)",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  transform: `translateY(${interpolate(p, [0, 1], [50, 0])}px)`,
                  opacity: p,
                }}
              >
                <div>
                  <span style={{ fontFamily: MONO, fontSize: 14, color: c.accent, fontWeight: 700, letterSpacing: "0.14em" }}>
                    {c.tag}
                  </span>
                  <h3 style={{ fontFamily: SERIF, fontSize: 48, marginTop: 18, lineHeight: 1.02 }}>{c.title}</h3>
                  <p style={{ fontSize: 23, lineHeight: 1.5, marginTop: 20, opacity: 0.85 }}>{c.desc}</p>
                </div>
                <div style={{ height: 6, borderRadius: 99, background: c.accent, width: "36%" }} />
              </div>
            );
          })}
        </div>
      </div>
      <FooterBar step="02 / 08 · Three Calm Views" />
    </AbsoluteFill>
  );
};

// ─── 3. SARVAM 105B SMART VOICE GUIDE ───
const Scene3VoiceGuide: React.FC = () => {
  const frame = useCurrentFrame();
  const speech = '"I want my family to be named as Test"';
  const chars = Math.min(speech.length, Math.floor(frame * 0.45));
  const extracted = frame > 140;
  const confirmed = frame > 290;

  return (
    <AbsoluteFill style={{ background: `linear-gradient(145deg, ${C.indigo}, ${C.nightDeep})`, color: "#fff", fontFamily: SANS }}>
      <TopPillNav dark active="Dashboard" />
      <div style={{ padding: "126px 88px 80px", display: "flex", gap: 56, alignItems: "center", height: "100%" }}>
        <div style={{ flex: 1 }}>
          <div style={{ fontFamily: MONO, fontSize: 16, letterSpacing: "0.18em", color: C.gold, fontWeight: 700 }}>
            SARVAM 105B · SMART ENTITY EXTRACTION
          </div>
          <h2 style={{ fontFamily: SERIF, fontSize: 66, lineHeight: 1.02, margin: "14px 0 24px" }}>
            Speak naturally. <span style={{ color: C.orange, fontStyle: "italic" }}>Zero filler words.</span>
          </h2>
          <div
            style={{
              padding: 32,
              borderRadius: 26,
              background: "rgba(255,255,255,0.08)",
              border: "1px solid rgba(255,255,255,0.18)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 16 }}>
              <WaveBars color={C.orange} count={14} height={38} active={!extracted} />
              <span style={{ fontFamily: MONO, fontSize: 14, color: C.gold }}>HEARD VIA MIC</span>
            </div>
            <div style={{ fontFamily: SERIF, fontStyle: "italic", fontSize: 38, color: "#fff", minHeight: 96 }}>
              {speech.slice(0, chars)}
            </div>
          </div>
        </div>

        <div
          style={{
            width: 620,
            borderRadius: 30,
            padding: 38,
            background: C.paper,
            color: C.ink,
            boxShadow: "0 38px 80px -24px rgba(0,0,0,0.6)",
          }}
        >
          <div style={{ fontFamily: MONO, fontSize: 14, color: C.saffron, fontWeight: 700, marginBottom: 20 }}>
            CREATE FAMILY FORM · AUTO-FILLED
          </div>
          <div style={{ fontSize: 16, color: C.muted, marginBottom: 8 }}>Family Name</div>
          <div
            style={{
              padding: "20px 24px",
              borderRadius: 18,
              border: `3px solid ${extracted ? C.emerald : "rgba(21,22,36,0.18)"}`,
              background: "#fff",
              fontSize: 36,
              fontWeight: 700,
              fontFamily: SERIF,
              color: extracted ? C.ink : "#9CA3AF",
            }}
          >
            {extracted ? "Test" : "Listening…"}
          </div>

          <div style={{ marginTop: 24, padding: 20, borderRadius: 18, background: "#FFF5ED", border: "1.5px solid rgba(201,75,26,0.3)" }}>
            <div style={{ fontFamily: MONO, fontSize: 13, color: C.saffron, fontWeight: 700 }}>
              BULBUL V4 FLASH READ-BACK
            </div>
            <div style={{ fontSize: 22, marginTop: 8, color: C.ink }}>
              {confirmed
                ? "✓ Confirmed! Creating your private album."
                : extracted
                  ? '"Got it — I set your family name to Test. Is that right?"'
                  : "Waiting for your sentence…"}
            </div>
          </div>
          <div style={{ marginTop: 18, fontSize: 15, color: C.muted }}>
            🔒 Invite codes are NEVER read aloud for privacy.
          </div>
        </div>
      </div>
      <FooterBar step="03 / 08 · Smart Voice Guide (Sarvam 105B)" dark />
    </AbsoluteFill>
  );
};

// ─── 4. 3 VOICES, 1 PHOTO + FOLLOW-UP QUESTION ───
const Scene4MultiVoice: React.FC = () => {
  const frame = useCurrentFrame();
  const active = frame < 150 ? 0 : frame < 300 ? 1 : 2;
  const speakers = [
    { name: "Dadu (Subir)", role: "In Loving Memory · Sample voice", quote: "Howrah Express after sunset with two steel tiffin boxes and midnight ginger chai in clay cups.", color: C.gold },
    { name: "Ma (Ananya)", role: "Contributor · Sample voice", quote: "We nearly dropped the muri packet laughing when the whistle blew early!", color: C.orange },
    { name: "Riya", role: "Contributor · Sample voice", quote: "Platform four glowing orange in the fog. Dadu handed me half his cup.", color: "#34D399" },
  ];
  return (
    <AbsoluteFill style={{ background: C.ivory, color: C.ink, fontFamily: SANS }}>
      <TopPillNav active="Trips" />
      <div style={{ padding: "126px 88px 80px" }}>
        <div style={{ fontFamily: MONO, fontSize: 16, letterSpacing: "0.18em", color: C.saffron, fontWeight: 700 }}>
          MULTI-PERSPECTIVE ORAL HISTORY · ZERO OVERWRITE
        </div>
        <h2 style={{ fontFamily: SERIF, fontSize: 68, lineHeight: 1.0, margin: "12px 0 34px" }}>
          Three voices. <span style={{ color: C.saffron, fontStyle: "italic" }}>One Puri Winter Trip photo.</span>
        </h2>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1.25fr", gap: 36, alignItems: "center" }}>
          <div style={{ borderRadius: 28, padding: 28, background: C.night, color: "#fff" }}>
            <div style={{ height: 290, borderRadius: 20, background: "linear-gradient(135deg, #2B2D5C 0%, #8E442A 65%, #E6BF70 100%)", padding: 24, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
              <span style={{ fontFamily: MONO, fontSize: 13, color: C.gold }}>CANONICAL PHOTO · EXIF GPS REMOVED</span>
              <div style={{ fontFamily: SERIF, fontSize: 42 }}>Kharagpur Midnight Chai</div>
            </div>
            <div style={{ marginTop: 18, padding: 18, borderRadius: 16, background: "#241E14", border: `1.5px solid ${C.gold}` }}>
              <div style={{ fontFamily: MONO, fontSize: 13, color: C.gold }}>1 GENTLE FOLLOW-UP QUESTION</div>
              <div style={{ fontSize: 20, marginTop: 6 }}>"Who packed the two steel tiffin boxes?"</div>
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            {speakers.map((s, i) => {
              const on = i === active;
              return (
                <div
                  key={s.name}
                  style={{
                    borderRadius: 24,
                    padding: "24px 28px",
                    background: on ? C.night : C.paper,
                    color: on ? "#fff" : C.ink,
                    border: `2px solid ${on ? s.color : "rgba(21,22,36,0.12)"}`,
                    transform: on ? "scale(1.02)" : "scale(1)",
                    transition: "all 0.3s",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ fontSize: 26, fontWeight: 700, color: on ? s.color : C.ink }}>{s.name}</span>
                    <span style={{ fontFamily: MONO, fontSize: 12, opacity: 0.75 }}>{s.role}</span>
                  </div>
                  <div style={{ fontFamily: SERIF, fontStyle: "italic", fontSize: 25, marginTop: 10, lineHeight: 1.35 }}>
                    "{s.quote}"
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <FooterBar step="04 / 08 · Multi-Voice Stories & Follow-Up" />
    </AbsoluteFill>
  );
};

// ─── 5. EASY LISTEN JUMP-IN & 11 LANGUAGES ───
const Scene5Listen: React.FC = () => {
  const frame = useCurrentFrame();
  const langs = ["English", "বাংলা", "हिन्दी", "ગુજરાતી", "ಕನ್ನಡ", "മലയാളം", "मराठी", "ଓଡ଼ିଆ", "ਪੰਜਾਬੀ", "தமிழ்", "తెలుగు"];
  const activeLang = Math.floor(frame / 48) % langs.length;
  return (
    <AbsoluteFill style={{ background: C.nightDeep, color: "#fff", fontFamily: SANS }}>
      <TopPillNav dark active="Senior" />
      <div style={{ padding: "124px 88px 80px" }}>
        <div style={{ fontFamily: MONO, fontSize: 16, letterSpacing: "0.18em", color: C.orange, fontWeight: 700 }}>
          EASY LISTEN MODE · PURE-SCRIPT 11-LANGUAGE ENGINE
        </div>
        <h2 style={{ fontFamily: SERIF, fontSize: 64, lineHeight: 1.0, margin: "10px 0 28px" }}>
          Ask once. <span style={{ color: C.gold, fontStyle: "italic" }}>Jump to the exact moment.</span>
        </h2>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginBottom: 30 }}>
          {langs.map((l, i) => (
            <span
              key={l}
              style={{
                padding: "10px 20px",
                borderRadius: 999,
                fontSize: 22,
                fontWeight: 700,
                background: i === activeLang ? C.orange : "rgba(255,255,255,0.08)",
                color: i === activeLang ? C.nightDeep : "#fff",
                border: `1.5px solid ${i === activeLang ? C.orange : "rgba(255,255,255,0.2)"}`,
              }}
            >
              {l}
            </span>
          ))}
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "0.9fr 1.1fr", gap: 36 }}>
          <div style={{ borderRadius: 28, padding: 34, background: "#171B3B", border: `2px solid ${C.orange}` }}>
            <div style={{ fontSize: 18, color: C.gold, fontWeight: 700 }}>ASKED BY VOICE</div>
            <div style={{ fontFamily: SERIF, fontStyle: "italic", fontSize: 38, marginTop: 12 }}>
              "Tell me about the Howrah Express ginger chai."
            </div>
            <div style={{ marginTop: 26, display: "flex", gap: 14 }}>
              <span style={{ padding: "10px 18px", borderRadius: 14, background: C.orange, color: C.nightDeep, fontWeight: 800 }}>
                A+ Large Text
              </span>
              <span style={{ padding: "10px 18px", borderRadius: 14, border: "2px solid rgba(255,255,255,0.35)", fontWeight: 700 }}>
                Hold / Tap Mic
              </span>
            </div>
          </div>

          <div style={{ borderRadius: 28, padding: 34, background: "#171B3B", border: `2px solid ${C.gold}` }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: 24, fontWeight: 700, color: C.gold }}>Dadu (Subir)</span>
              <span style={{ fontFamily: MONO, fontSize: 13, background: C.orange, color: C.nightDeep, padding: "6px 12px", borderRadius: 99, fontWeight: 800 }}>
                SAMPLE VOICE
              </span>
            </div>
            <div style={{ fontSize: 27, marginTop: 14, lineHeight: 1.4 }}>
              "Stopped at Kharagpur at midnight for hot ginger chai in clay cups."
            </div>
            <div style={{ marginTop: 24 }}>
              <WaveBars color={C.orange} count={24} height={46} />
              <div style={{ fontFamily: MONO, fontSize: 14, color: C.gold, marginTop: 10 }}>
                JUMPED TO 00:11 (ESTIMATED) · 0.6s EARLY SEEK
              </div>
            </div>
          </div>
        </div>
      </div>
      <FooterBar step="05 / 08 · Jump-In Recall & 11 Pure-Script Languages" dark />
    </AbsoluteFill>
  );
};

// ─── 6. PRINTABLE QR POSTCARD & REVOKE ───
const Scene6QR: React.FC = () => {
  const frame = useCurrentFrame();
  const revoked = frame > 315;
  return (
    <AbsoluteFill style={{ background: C.ivory, color: C.ink, fontFamily: SANS }}>
      <TopPillNav active="Trips" />
      <div style={{ padding: "126px 88px 80px", display: "flex", alignItems: "center", gap: 60, height: "100%" }}>
        <div style={{ flex: 1 }}>
          <div style={{ fontFamily: MONO, fontSize: 16, letterSpacing: "0.18em", color: C.saffron, fontWeight: 700 }}>
            PRINTABLE A5 MEMORY POSTCARD
          </div>
          <h2 style={{ fontFamily: SERIF, fontSize: 68, lineHeight: 1.0, margin: "12px 0 24px" }}>
            Share one memory. <span style={{ color: C.saffron, fontStyle: "italic" }}>Never the whole vault.</span>
          </h2>
          <p style={{ fontSize: 25, lineHeight: 1.5, color: C.muted }}>
            Grandparents point any phone camera at the fridge postcard — zero login, zero menus. Revoke the token anytime and printed copies close immediately.
          </p>
        </div>

        <div
          style={{
            width: 580,
            borderRadius: 28,
            padding: 34,
            background: C.paper,
            border: "2px solid rgba(21,22,36,0.16)",
            boxShadow: "0 34px 72px -28px rgba(21,22,36,0.35)",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", fontFamily: MONO, fontSize: 13, color: C.muted }}>
            <span>THE SEN FAMILY</span>
            <span>DEC 2023</span>
          </div>
          <div style={{ fontFamily: SERIF, fontSize: 38, marginTop: 14 }}>Howrah Express Chai</div>
          <div style={{ fontFamily: SERIF, fontStyle: "italic", fontSize: 22, color: C.muted, marginTop: 6 }}>
            "Never sleep through Kharagpur." — Dadu
          </div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 28, borderTop: "1.5px solid rgba(21,22,36,0.12)", paddingTop: 24 }}>
            <div>
              <div style={{ fontWeight: 800, fontSize: 20 }}>
                {revoked ? "Link revoked by family" : "Scan to listen · No login"}
              </div>
              <div style={{ fontSize: 16, color: revoked ? "#B91C1C" : C.muted, marginTop: 6 }}>
                {revoked ? "HTTP 410 Gone instantly" : "30-day expiry · Private token hash"}
              </div>
            </div>
            <QrGrid size={196} revoked={revoked} />
          </div>
        </div>
      </div>
      <FooterBar step="06 / 08 · Printable QR Postcard & Instant Revoke" />
    </AbsoluteFill>
  );
};

// ─── 7. CALENDAR, IN LOVING MEMORY & CLOSED-APP WEB PUSH ───
const Scene7Alerts: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pushY = interpolate(spring({ frame: Math.max(0, frame - 70), fps, config: { damping: 14 } }), [0, 1], [-180, 0]);
  return (
    <AbsoluteFill style={{ background: `linear-gradient(155deg, ${C.indigo}, ${C.night})`, color: "#fff", fontFamily: SANS }}>
      <TopPillNav dark active="Calendar" />
      {/* Incoming OS Web Push toast sliding in */}
      <div
        style={{
          position: "absolute",
          top: 108,
          right: 76,
          width: 500,
          borderRadius: 24,
          padding: 20,
          background: "rgba(255,255,255,0.96)",
          color: C.ink,
          boxShadow: "0 28px 60px -18px rgba(0,0,0,0.6)",
          display: "flex",
          gap: 16,
          alignItems: "center",
          transform: `translateY(${pushY}px)`,
          zIndex: 30,
        }}
      >
        <Img src={staticFile("brand/smriti-mark.png")} style={{ width: 48, height: 48, borderRadius: 12, objectFit: "cover" }} />
        <div>
          <div style={{ fontFamily: MONO, fontSize: 11, color: C.saffron, fontWeight: 700 }}>
            WEB PUSH · DELIVERED TO CLOSED PHONE
          </div>
          <div style={{ fontWeight: 800, fontSize: 18 }}>Ma&apos;s birthday tomorrow · 10:00 AM</div>
          <div style={{ fontSize: 14, color: C.muted }}>Auto-translated in each relative&apos;s language</div>
        </div>
      </div>

      <div style={{ padding: "170px 88px 80px", display: "grid", gridTemplateColumns: "1fr 1fr", gap: 40, alignItems: "center" }}>
        <div>
          <div style={{ fontFamily: MONO, fontSize: 16, letterSpacing: "0.18em", color: C.gold, fontWeight: 700 }}>
            CALENDAR · DIGNITY · HELPLINE
          </div>
          <h2 style={{ fontFamily: SERIF, fontSize: 64, lineHeight: 1.02, margin: "14px 0 24px" }}>
            Gentle reminders, <span style={{ color: C.gold, fontStyle: "italic" }}>even when closed.</span>
          </h2>
          <p style={{ fontSize: 23, lineHeight: 1.5, color: "#D4CEE3" }}>
            Daily 10:00 AM IST reminders, real-time question alerts, and encrypted VAPID Web Push keep families close without guilt-tripping.
          </p>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
          <div style={{ borderRadius: 26, padding: 30, background: "#2A2416", border: `2px solid ${C.gold}` }}>
            <div style={{ fontFamily: MONO, fontSize: 13, color: C.gold, fontWeight: 700 }}>
              ★ IN LOVING MEMORY
            </div>
            <div style={{ fontFamily: SERIF, fontSize: 36, marginTop: 8 }}>Dadu (Subir)</div>
            <div style={{ fontSize: 20, marginTop: 8, color: "#F4EFE6" }}>
              "Remembered on Dec 24 — listen to his Puri trip story." (All call buttons hidden automatically.)
            </div>
          </div>

          <div style={{ borderRadius: 26, padding: 30, background: "#0B2E26", border: "2px solid #34D399" }}>
            <div style={{ fontFamily: MONO, fontSize: 13, color: "#6EE7B7", fontWeight: 700 }}>
              FAMILY HELPLINE &amp; ALERTS
            </div>
            <div style={{ fontSize: 26, fontWeight: 700, marginTop: 8 }}>
              One-tap Call Admin + WhatsApp Invite Cards
            </div>
          </div>
        </div>
      </div>
      <FooterBar step="07 / 08 · Calendar, Remembrance & Web Push" dark />
    </AbsoluteFill>
  );
};

// ─── 8. OUTRO ───
const Scene8Outro: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame, fps, config: { damping: 14 } });
  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(ellipse 65% 55% at 50% 35%, rgba(201,75,26,0.22), ${C.nightDeep})`,
        color: "#fff",
        fontFamily: SANS,
        alignItems: "center",
        justifyContent: "center",
        textAlign: "center",
        padding: 80,
      }}
    >
      <div style={{ transform: `scale(${interpolate(s, [0, 1], [0.92, 1])})` }}>
        <Img
          src={staticFile("brand/smriti-logo.jpg")}
          style={{
            width: 140,
            height: 140,
            borderRadius: 32,
            objectFit: "cover",
            marginBottom: 28,
            border: `2.5px solid ${C.gold}`,
            boxShadow: "0 24px 60px -16px rgba(0,0,0,0.65)",
          }}
        />
        <h2 style={{ fontFamily: SERIF, fontSize: 84, lineHeight: 0.96, margin: 0 }}>
          Keep one story alive <span style={{ color: C.orange, fontStyle: "italic" }}>tonight.</span>
        </h2>
        <div style={{ display: "flex", gap: 24, justifyContent: "center", marginTop: 34, fontSize: 22, color: C.gold, fontWeight: 700 }}>
          <span>26/26 Security Checks</span>
          <span>·</span>
          <span>Zero Voice Cloning</span>
          <span>·</span>
          <span>11 Languages Live</span>
        </div>
        <div style={{ marginTop: 38, padding: "18px 42px", borderRadius: 999, background: C.saffron, color: "#fff", display: "inline-block", fontSize: 28, fontWeight: 800 }}>
          smriti-sarvam.vercel.app
        </div>
      </div>
    </AbsoluteFill>
  );
};

export const SmritiShowcase: React.FC = () => {
  let cursor = 0;
  const place = (dur: number) => {
    const from = cursor;
    cursor += dur;
    return { from, durationInFrames: dur };
  };

  const s1 = place(SCENE_DURATIONS.intro);
  const s2 = place(SCENE_DURATIONS.views);
  const s3 = place(SCENE_DURATIONS.voiceguide);
  const s4 = place(SCENE_DURATIONS.multivoice);
  const s5 = place(SCENE_DURATIONS.listen);
  const s6 = place(SCENE_DURATIONS.qr);
  const s7 = place(SCENE_DURATIONS.alerts);
  const s8 = place(SCENE_DURATIONS.outro);

  return (
    <AbsoluteFill style={{ background: C.nightDeep }}>
      <Sequence {...s1}><Audio src={staticFile("vo-v5/01-intro.mp3")} /><SceneFade duration={s1.durationInFrames}><Scene1Intro /></SceneFade></Sequence>
      <Sequence {...s2}><Audio src={staticFile("vo-v5/02-views.mp3")} /><SceneFade duration={s2.durationInFrames}><Scene2Views /></SceneFade></Sequence>
      <Sequence {...s3}><Audio src={staticFile("vo-v5/03-voiceguide.mp3")} /><SceneFade duration={s3.durationInFrames}><Scene3VoiceGuide /></SceneFade></Sequence>
      <Sequence {...s4}><Audio src={staticFile("vo-v5/04-multivoice.mp3")} /><SceneFade duration={s4.durationInFrames}><Scene4MultiVoice /></SceneFade></Sequence>
      <Sequence {...s5}><Audio src={staticFile("vo-v5/05-listen.mp3")} /><SceneFade duration={s5.durationInFrames}><Scene5Listen /></SceneFade></Sequence>
      <Sequence {...s6}><Audio src={staticFile("vo-v5/06-qr.mp3")} /><SceneFade duration={s6.durationInFrames}><Scene6QR /></SceneFade></Sequence>
      <Sequence {...s7}><Audio src={staticFile("vo-v5/07-alerts.mp3")} /><SceneFade duration={s7.durationInFrames}><Scene7Alerts /></SceneFade></Sequence>
      <Sequence {...s8}><Audio src={staticFile("vo-v5/08-outro.mp3")} /><SceneFade duration={s8.durationInFrames}><Scene8Outro /></SceneFade></Sequence>
    </AbsoluteFill>
  );
};
