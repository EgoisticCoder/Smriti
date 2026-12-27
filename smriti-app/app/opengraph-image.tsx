import { ImageResponse } from "next/og";

export const alt = "Smriti — Speak once. Hear them forever.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/**
 * Pure typographic editorial Open Graph share card matching Smriti's
 * twilight-indigo, archival ivory, tangerine, and marigold palette.
 * Uses zero custom logo/emblem/wordmark artwork.
 */
export default function OgImage() {
  const waveHeights = [24, 52, 76, 40, 92, 64, 108, 48, 86, 36, 70, 98, 56, 82, 44, 68, 90, 42, 74, 30];

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          background: "linear-gradient(135deg, #1B1E4B 0%, #121436 62%, #0C0E24 100%)",
          color: "#FAF7F2",
          fontFamily: "Georgia, serif",
          position: "relative",
        }}
      >
        {/* Top subtle border accent */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderBottom: "1px solid rgba(250, 247, 242, 0.16)",
            paddingBottom: "24px",
          }}
        >
          <div style={{ display: "flex", alignItems: "baseline", gap: "18px" }}>
            <span style={{ fontSize: "40px", fontWeight: 700, letterSpacing: "-0.02em" }}>
              Smriti
            </span>
            <span style={{ fontFamily: "sans-serif", fontSize: "18px", color: "#F5C451", letterSpacing: "0.08em" }}>
              FAMILY VOICE ARCHIVE
            </span>
          </div>
          <span
            style={{
              fontFamily: "sans-serif",
              fontSize: "18px",
              letterSpacing: "0.14em",
              textTransform: "uppercase",
              color: "#E6BF70",
              border: "1px solid rgba(230, 191, 112, 0.45)",
              borderRadius: "999px",
              padding: "8px 20px",
            }}
          >
            11 Indian Languages · Voice Archive
          </span>
        </div>

        {/* Center editorial headline */}
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              fontSize: "76px",
              lineHeight: 1.04,
              fontWeight: 600,
              letterSpacing: "-0.03em",
              maxWidth: "960px",
            }}
          >
            <span>Speak once.</span>
            <span style={{ display: "flex", gap: "18px" }}>
              <span>Hear them</span>
              <span style={{ color: "#F26E22", fontStyle: "italic" }}>forever.</span>
            </span>
          </div>
          <div
            style={{
              fontFamily: "sans-serif",
              fontSize: "28px",
              lineHeight: 1.4,
              color: "#D0CBE0",
              maxWidth: "820px",
            }}
          >
            Private family photos paired with 30-second voice stories, gentle reminders, and one-tap Easy Listen Mode.
          </div>
        </div>

        {/* Bottom harmonic bar & clickable domain hint */}
        <div
          style={{
            display: "flex",
            alignItems: "flex-end",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "flex-end", gap: "8px", height: "64px" }}>
            {waveHeights.map((h, idx) => (
              <div
                key={idx}
                style={{
                  width: "8px",
                  height: `${Math.round((h / 110) * 60)}px`,
                  borderRadius: "999px",
                  background: idx % 4 === 0 ? "#F5C451" : "#F26E22",
                  opacity: idx % 2 === 0 ? 0.95 : 0.65,
                }}
              />
            ))}
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "12px",
              fontFamily: "sans-serif",
              fontSize: "24px",
              fontWeight: 600,
              color: "#FAF7F2",
              background: "#C94B1A",
              padding: "12px 26px",
              borderRadius: "999px",
            }}
          >
            smriti-sarvam.vercel.app
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
