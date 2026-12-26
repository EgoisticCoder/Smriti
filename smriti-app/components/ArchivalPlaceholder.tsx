import React from "react";

type SceneTheme = "puri" | "puja" | "kitchen" | "archive";

function detectTheme(hint?: string | null): SceneTheme {
  const s = (hint ?? "").toLowerCase();
  if (s.includes("puri") || s.includes("train") || s.includes("station") || s.includes("railway")) {
    return "puri";
  }
  if (s.includes("puja") || s.includes("lamp") || s.includes("courtyard") || s.includes("durga")) {
    return "puja";
  }
  if (s.includes("kitchen") || s.includes("recipe") || s.includes("hilsa") || s.includes("tea")) {
    return "kitchen";
  }
  return "archive";
}

/**
 * Tasteful generated inline SVG archival placeholder illustrations.
 * Used strictly when seed JPEGs aren't uploaded to `smriti-demo-assets` yet
 * or for illustrative landing previews — zero external stock image URLs!
 */
export function ArchivalPlaceholder({
  hint,
  label,
  className = "h-full w-full",
}: {
  hint?: string | null;
  label?: string;
  className?: string;
}) {
  const theme = detectTheme(hint ?? label);

  if (theme === "puri") {
    return (
      <div
        className={`relative overflow-hidden bg-gradient-to-br from-[#23275E] via-[#3A3E7A] to-[#D47A46] ${className}`}
        role="img"
        aria-label={label ?? "Illustrated archival scene of a midnight railway station"}
      >
        <svg viewBox="0 0 400 280" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id="puriSky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1B1E4B" />
              <stop offset="68%" stopColor="#463B6B" />
              <stop offset="100%" stopColor="#E68A45" />
            </linearGradient>
          </defs>
          <rect width="400" height="280" fill="url(#puriSky)" />
          <circle cx="315" cy="74" r="28" fill="#F5C451" fillOpacity="0.88" />
          <circle cx="315" cy="74" r="52" fill="#F5C451" fillOpacity="0.16" />
          {/* Mist bands */}
          <ellipse cx="140" cy="182" rx="180" ry="22" fill="#FAF7F2" fillOpacity="0.12" />
          {/* Platform canopy */}
          <path d="M0 116 L248 130 L248 142 L0 132 Z" fill="#121436" fillOpacity="0.85" />
          <rect x="46" y="130" width="6" height="82" fill="#121436" fillOpacity="0.8" />
          <rect x="176" y="136" width="6" height="76" fill="#121436" fillOpacity="0.8" />
          {/* Lantern glows */}
          <circle cx="98" cy="138" r="16" fill="#F5C451" fillOpacity="0.28" />
          <circle cx="98" cy="138" r="4" fill="#FFF3C4" />
          <circle cx="212" cy="144" r="14" fill="#F5C451" fillOpacity="0.24" />
          <circle cx="212" cy="144" r="3.5" fill="#FFF3C4" />
          {/* Express train silhouette */}
          <rect x="236" y="152" width="164" height="58" rx="6" fill="#171A3D" />
          <rect x="252" y="168" width="22" height="16" rx="2" fill="#F5C451" fillOpacity="0.82" />
          <rect x="284" y="168" width="22" height="16" rx="2" fill="#F5C451" fillOpacity="0.72" />
          <rect x="316" y="168" width="22" height="16" rx="2" fill="#F5C451" fillOpacity="0.8" />
          <rect x="348" y="168" width="22" height="16" rx="2" fill="#F5C451" fillOpacity="0.65" />
          {/* Platform deck & tracks */}
          <rect x="0" y="206" width="400" height="74" fill="#1D1933" />
          <line x1="0" y1="226" x2="400" y2="226" stroke="#F5C451" strokeOpacity="0.35" strokeWidth="2" />
          {/* Two clay chai cups foreground silhouette */}
          <path d="M126 248 L131 224 H147 L152 248 Z" fill="#D47A46" />
          <path d="M162 248 L167 228 H181 L186 248 Z" fill="#C46838" />
          <path d="M139 218 C136 210 144 206 141 198" stroke="#FAF7F2" strokeOpacity="0.45" strokeWidth="2" strokeLinecap="round" fill="none" />
          <path d="M174 222 C171 214 179 210 176 202" stroke="#FAF7F2" strokeOpacity="0.4" strokeWidth="2" strokeLinecap="round" fill="none" />
        </svg>
        {label ? (
          <span className="absolute bottom-2.5 left-3 rounded-full bg-[#121436]/75 px-2.5 py-1 text-[10px] font-medium tracking-wide text-[#FAF7F2]/90 backdrop-blur-sm">
            {label}
          </span>
        ) : null}
      </div>
    );
  }

  if (theme === "puja") {
    return (
      <div
        className={`relative overflow-hidden bg-gradient-to-br from-[#2B1730] via-[#6F2D3A] to-[#E68A45] ${className}`}
        role="img"
        aria-label={label ?? "Illustrated archival scene of courtyard brass lamps at dusk"}
      >
        <svg viewBox="0 0 400 280" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
          <defs>
            <radialGradient id="lampGlow" cx="50%" cy="62%" r="55%">
              <stop offset="0%" stopColor="#F5C451" stopOpacity="0.65" />
              <stop offset="100%" stopColor="#2B1730" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="400" height="280" fill="#2A1833" />
          <rect width="400" height="280" fill="url(#lampGlow)" />
          {/* Courtyard arches */}
          <path d="M36 280 V120 Q36 62 96 62 Q156 62 156 120 V280 Z" fill="#411F33" />
          <path d="M176 280 V110 Q176 48 242 48 Q308 48 308 110 V280 Z" fill="#351A2E" />
          <path d="M326 280 V132 Q326 84 374 84 Q400 84 400 132 V280 Z" fill="#411F33" />
          {/* Marigold garlands */}
          <path d="M24 68 Q96 108 168 68 Q242 112 316 68 Q364 98 400 72" stroke="#F26E22" strokeWidth="8" strokeLinecap="round" strokeDasharray="10 6" fill="none" />
          <path d="M24 72 Q96 112 168 72 Q242 116 316 72 Q364 102 400 76" stroke="#F5C451" strokeWidth="4" strokeLinecap="round" strokeDasharray="6 10" fill="none" />
          {/* Floor & brass diyas */}
          <rect x="0" y="218" width="400" height="62" fill="#221226" />
          {[92, 162, 232, 304].map((x, idx) => (
            <g key={x}>
              <circle cx={x} cy={222 - (idx % 2) * 8} r="28" fill="#F5C451" fillOpacity="0.16" />
              <path
                d={`M${x - 16} ${234 - (idx % 2) * 8} Q${x} ${248 - (idx % 2) * 8} ${x + 16} ${234 - (idx % 2) * 8} Z`}
                fill="#C87E32"
              />
              <path
                d={`M${x} ${212 - (idx % 2) * 8} Q${x + 6} ${224 - (idx % 2) * 8} ${x} ${232 - (idx % 2) * 8} Q${x - 6} ${224 - (idx % 2) * 8} ${x} ${212 - (idx % 2) * 8} Z`}
                fill="#FFF1B8"
              />
            </g>
          ))}
        </svg>
        {label ? (
          <span className="absolute bottom-2.5 left-3 rounded-full bg-[#121436]/75 px-2.5 py-1 text-[10px] font-medium tracking-wide text-[#FAF7F2]/90 backdrop-blur-sm">
            {label}
          </span>
        ) : null}
      </div>
    );
  }

  if (theme === "kitchen") {
    return (
      <div
        className={`relative overflow-hidden bg-gradient-to-br from-[#F4EBDD] via-[#E9D7BC] to-[#CFA478] ${className}`}
        role="img"
        aria-label={label ?? "Illustrated archival scene of a sunlit Sunday kitchen"}
      >
        <svg viewBox="0 0 400 280" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
          <rect width="400" height="280" fill="#EFE4D2" />
          {/* Warm window sunbeam */}
          <polygon points="0,0 168,0 296,280 76,280" fill="#FFF8E7" fillOpacity="0.6" />
          {/* Shelf */}
          <rect x="0" y="204" width="400" height="76" fill="#C9A27C" />
          <line x1="0" y1="204" x2="400" y2="204" stroke="#8C6239" strokeWidth="3" />
          {/* Blue recipe tin */}
          <rect x="88" y="138" width="92" height="70" rx="6" fill="#2A4D7C" />
          <rect x="84" y="130" width="100" height="14" rx="4" fill="#1D395F" />
          <rect x="108" y="158" width="52" height="24" rx="3" fill="#FAF7F2" fillOpacity="0.92" />
          <line x1="116" y1="167" x2="152" y2="167" stroke="#2A4D7C" strokeWidth="2" strokeLinecap="round" />
          <line x1="116" y1="175" x2="142" y2="175" stroke="#2A4D7C" strokeWidth="2" strokeLinecap="round" strokeOpacity="0.6" />
          {/* Brass mortar & pestle */}
          <path d="M222 174 H276 L266 212 H232 Z" fill="#C88E38" />
          <rect x="256" y="138" width="8" height="44" rx="4" transform="rotate(24 256 138)" fill="#B57B27" />
          {/* Two steel tumblers */}
          <rect x="306" y="168" width="26" height="40" rx="4" fill="#B6BDC9" />
          <rect x="342" y="176" width="24" height="32" rx="4" fill="#9AA2B0" />
        </svg>
        {label ? (
          <span className="absolute bottom-2.5 left-3 rounded-full bg-[#171A3D]/80 px-2.5 py-1 text-[10px] font-medium tracking-wide text-[#FAF7F2]/95">
            {label}
          </span>
        ) : null}
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-br from-[#F2ECE3] via-[#E8DFD2] to-[#D8CBB8] ${className}`}
      role="img"
      aria-label={label ?? "Archival family memory frame"}
    >
      <svg viewBox="0 0 400 280" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
        <rect width="400" height="280" fill="#EFE7DA" />
        <rect x="28" y="28" width="344" height="224" rx="14" stroke="#171A3D" strokeOpacity="0.14" strokeWidth="1.5" strokeDasharray="6 6" fill="none" />
        <circle cx="200" cy="126" r="34" fill="#F26E22" fillOpacity="0.14" />
        <path
          d="M170 126H182L190 104L200 148L210 112L218 126H230"
          stroke="#171A3D"
          strokeOpacity="0.55"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
        <text x="200" y="192" textAnchor="middle" fill="#525878" fontSize="13" fontFamily="sans-serif">
          Archival Memory Frame
        </text>
      </svg>
      {label ? (
        <span className="absolute bottom-2.5 left-3 rounded-full bg-[#171A3D]/80 px-2.5 py-1 text-[10px] font-medium tracking-wide text-[#FAF7F2]/95">
          {label}
        </span>
      ) : null}
    </div>
  );
}
