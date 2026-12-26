import React from "react";

/** Painterly fine-art vector print: Durga Puja evening courtyard with glowing lantern bokeh. */
export function ArtPujaPrint({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 420 290"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="puja-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#17162E" />
          <stop offset="48%" stopColor="#2F1F3E" />
          <stop offset="82%" stopColor="#72332F" />
          <stop offset="100%" stopColor="#B85629" />
        </linearGradient>
        <radialGradient id="lantern-glow" cx="50%" cy="42%" r="48%">
          <stop offset="0%" stopColor="#FFE8B0" stopOpacity="0.9" />
          <stop offset="32%" stopColor="#E98639" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#C94B1A" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="arch-warmth" cx="50%" cy="88%" r="45%">
          <stop offset="0%" stopColor="#FFD88A" stopOpacity="0.72" />
          <stop offset="55%" stopColor="#D65F26" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#2F1F3E" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="420" height="290" fill="url(#puja-sky)" />
      <ellipse cx="210" cy="126" rx="145" ry="110" fill="url(#lantern-glow)" />
      <ellipse cx="210" cy="240" rx="150" ry="90" fill="url(#arch-warmth)" />

      {/* Soft bokeh light spheres */}
      <circle cx="84" cy="76" r="16" fill="#F2BE68" opacity="0.16" />
      <circle cx="342" cy="88" r="22" fill="#E87A3E" opacity="0.14" />
      <circle cx="122" cy="138" r="10" fill="#FFE6B3" opacity="0.22" />
      <circle cx="304" cy="144" r="12" fill="#F2BE68" opacity="0.2" />
      <circle cx="62" cy="186" r="26" fill="#E56A32" opacity="0.09" />

      {/* Thin curved festoon cord */}
      <path
        d="M -10 54 Q 105 98 210 68 T 430 56"
        stroke="#131020"
        strokeWidth="1.2"
        opacity="0.7"
      />
      {[42, 86, 134, 286, 336, 382].map((x, idx) => (
        <circle
          key={x}
          cx={x}
          cy={idx % 2 === 0 ? 78 : 70}
          r={idx % 2 === 0 ? 4 : 3.2}
          fill={idx % 2 === 0 ? "#FFE2A6" : "#F08F44"}
          opacity="0.92"
        />
      ))}

      {/* Sculptural architectural Bengali arch silhouette */}
      <path
        d="M 52 290 L 52 178 Q 52 138 98 134 L 118 134 Q 152 134 210 86 Q 268 134 302 134 L 322 134 Q 368 138 368 178 L 368 290 Z"
        fill="#191326"
        opacity="0.9"
      />
      <path
        d="M 140 290 L 140 206 Q 140 162 210 144 Q 280 162 280 206 L 280 290 Z"
        fill="#4A2122"
      />
      <path
        d="M 164 290 L 164 214 Q 164 180 210 166 Q 256 180 256 214 L 256 290 Z"
        fill="#D96B2B"
        opacity="0.72"
      />
      <path
        d="M 184 290 L 184 224 Q 184 198 210 188 Q 236 198 236 224 L 236 290 Z"
        fill="#FFE0A3"
        opacity="0.88"
      />

      {/* Delicate hanging brass lantern */}
      <line x1="210" y1="0" x2="210" y2="96" stroke="#120E1D" strokeWidth="1.5" />
      <path
        d="M 196 104 Q 210 92 224 104 L 228 128 Q 210 142 192 128 Z"
        fill="#FFDFA0"
        stroke="#C94B1A"
        strokeWidth="1.5"
      />
      <line x1="210" y1="98" x2="210" y2="136" stroke="#C94B1A" strokeWidth="1" opacity="0.55" />
      <line x1="201" y1="102" x2="200" y2="133" stroke="#C94B1A" strokeWidth="0.9" opacity="0.45" />
      <line x1="219" y1="102" x2="220" y2="133" stroke="#C94B1A" strokeWidth="0.9" opacity="0.45" />
      <path d="M 205 137 L 210 156 L 215 137" stroke="#E8A94A" strokeWidth="1.5" fill="none" />

      {/* Wet courtyard floor reflection sheen */}
      <rect y="256" width="420" height="34" fill="#140F1F" opacity="0.82" />
      <ellipse cx="210" cy="272" rx="68" ry="10" fill="#FFD38A" opacity="0.28" />
    </svg>
  );
}

/** Painterly fine-art vector print: Puri sunrise over serene Bay of Bengal horizon. */
export function ArtPuriPrint({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 420 290"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="puri-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1D2A4A" />
          <stop offset="36%" stopColor="#484C72" />
          <stop offset="68%" stopColor="#C47D64" />
          <stop offset="100%" stopColor="#F0B982" />
        </linearGradient>
        <linearGradient id="puri-sea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#495A7A" />
          <stop offset="48%" stopColor="#263657" />
          <stop offset="100%" stopColor="#141C33" />
        </linearGradient>
        <radialGradient id="puri-sun-glow" cx="50%" cy="62%" r="45%">
          <stop offset="0%" stopColor="#FFF0CA" stopOpacity="0.95" />
          <stop offset="35%" stopColor="#F2A45A" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#C47D64" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="420" height="176" fill="url(#puri-sky)" />
      <rect width="420" height="176" fill="url(#puri-sun-glow)" />

      {/* Soft painted clouds */}
      <ellipse cx="92" cy="74" rx="74" ry="12" fill="#FBE5CB" opacity="0.22" />
      <ellipse cx="330" cy="60" rx="88" ry="11" fill="#FBE5CB" opacity="0.18" />
      <ellipse cx="290" cy="112" rx="64" ry="8" fill="#F6C89F" opacity="0.26" />

      {/* Quiet rising sun */}
      <circle cx="210" cy="168" r="46" fill="#FFE7BA" opacity="0.92" />
      <circle cx="210" cy="168" r="64" fill="#F5BA72" opacity="0.18" />

      {/* Sea birds in minimal strokes */}
      <path d="M 128 84 Q 134 78 140 84 Q 146 78 152 84" stroke="#1E2036" strokeWidth="1.2" opacity="0.5" />
      <path d="M 278 68 Q 283 63 288 68 Q 293 63 298 68" stroke="#1E2036" strokeWidth="1.1" opacity="0.45" />

      {/* Calm ocean plane */}
      <rect y="176" width="420" height="114" fill="url(#puri-sea)" />

      {/* Sun reflection ribbons across water */}
      {[184, 194, 206, 218, 232, 248].map((y, idx) => (
        <rect
          key={y}
          x={168 - idx * 6 + (idx % 2) * 14}
          y={y}
          width={84 - idx * 8}
          height={idx < 2 ? 3 : 2}
          rx="1.5"
          fill="#FFE0A6"
          opacity={0.72 - idx * 0.09}
        />
      ))}

      {/* Graceful fishing boat silhouette */}
      <path
        d="M 88 182 Q 112 192 142 182 L 136 177 L 94 177 Z"
        fill="#16182A"
      />
      <line x1="115" y1="177" x2="115" y2="146" stroke="#16182A" strokeWidth="1.5" />
      <path d="M 116 148 Q 132 160 128 175 L 116 174 Z" fill="#F2DEC4" opacity="0.82" />

      {/* Shore curve & warm sand */}
      <path
        d="M 0 256 Q 150 242 290 264 T 420 254 L 420 290 L 0 290 Z"
        fill="#C9A882"
        opacity="0.45"
      />
      <path
        d="M 0 258 Q 150 244 290 266 T 420 256"
        stroke="#F6EFE2"
        strokeWidth="1.4"
        opacity="0.55"
      />
    </svg>
  );
}

/** Minimalist fine-art print: Quiet sealed letter / unanswered question waiting for family. */
export function ArtInboxPrint({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 420 290"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="inbox-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#1B1C30" />
          <stop offset="100%" stopColor="#111220" />
        </linearGradient>
        <radialGradient id="seal-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#E56A32" stopOpacity="0.34" />
          <stop offset="100%" stopColor="#E56A32" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="420" height="290" fill="url(#inbox-bg)" />
      <circle cx="210" cy="145" r="130" fill="url(#seal-glow)" />

      {/* Concentric delicate acoustic rings */}
      <circle cx="210" cy="145" r="108" stroke="#F4EFE6" strokeWidth="0.7" opacity="0.1" />
      <circle cx="210" cy="145" r="84" stroke="#E6BF70" strokeWidth="0.7" opacity="0.16" />

      {/* Heirloom envelope silhouette */}
      <rect
        x="108"
        y="84"
        width="204"
        height="122"
        rx="4"
        fill="#F4EFE6"
        opacity="0.96"
      />
      <path
        d="M 108 86 L 210 156 L 312 86"
        stroke="#151624"
        strokeWidth="1.2"
        opacity="0.22"
      />
      <path
        d="M 108 206 L 178 140 M 312 206 L 242 140"
        stroke="#151624"
        strokeWidth="1"
        opacity="0.12"
      />

      {/* Terracotta wax seal */}
      <circle cx="210" cy="154" r="21" fill="#C94B1A" />
      <circle cx="210" cy="154" r="16" stroke="#F4EFE6" strokeWidth="0.9" opacity="0.55" />
      <path
        d="M 205 149 C 205 144 215 144 215 149 C 215 153 210 153.5 210 157"
        stroke="#F4EFE6"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <circle cx="210" cy="161.5" r="1.3" fill="#F4EFE6" />
    </svg>
  );
}

/** Delicate single-stroke geometric emblem: Real Voices First */
export function EmblemVoice({ className = "" }: { className?: string }) {
  return (
    <svg width="40" height="40" viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
      <line x1="6" y1="20" x2="6" y2="20" stroke="#C94B1A" strokeWidth="1.5" strokeLinecap="round" />
      <line x1="10" y1="14" x2="10" y2="26" stroke="#151624" strokeWidth="1.4" strokeLinecap="round" />
      <line x1="15" y1="9" x2="15" y2="31" stroke="#151624" strokeWidth="1.4" strokeLinecap="round" />
      <line x1="20" y1="4" x2="20" y2="36" stroke="#C94B1A" strokeWidth="1.6" strokeLinecap="round" />
      <line x1="25" y1="11" x2="25" y2="29" stroke="#151624" strokeWidth="1.4" strokeLinecap="round" />
      <line x1="30" y1="15" x2="30" y2="25" stroke="#151624" strokeWidth="1.4" strokeLinecap="round" />
      <line x1="35" y1="18" x2="35" y2="22" stroke="#C9963B" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

/** Delicate single-stroke geometric emblem: Private & Isolated */
export function EmblemLock({ className = "" }: { className?: string }) {
  return (
    <svg width="40" height="40" viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
      <circle cx="20" cy="20" r="16" stroke="#151624" strokeWidth="1.1" opacity="0.22" />
      <rect x="12" y="18" width="16" height="12" rx="2.5" stroke="#151624" strokeWidth="1.4" />
      <path d="M 15.5 18 V 14.5 A 4.5 4.5 0 0 1 24.5 14.5 V 18" stroke="#C94B1A" strokeWidth="1.4" strokeLinecap="round" />
      <circle cx="20" cy="24" r="1.6" fill="#C94B1A" />
    </svg>
  );
}

/** Delicate single-stroke geometric emblem: Built for Low Vision */
export function EmblemVision({ className = "" }: { className?: string }) {
  return (
    <svg width="40" height="40" viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
      <path
        d="M 4 20 Q 20 7 36 20 Q 20 33 4 20 Z"
        stroke="#151624"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <circle cx="20" cy="20" r="5.5" stroke="#C94B1A" strokeWidth="1.4" />
      <circle cx="20" cy="20" r="2" fill="#151624" />
      <circle cx="20" cy="20" r="10.5" stroke="#C9963B" strokeWidth="0.8" opacity="0.45" />
    </svg>
  );
}
