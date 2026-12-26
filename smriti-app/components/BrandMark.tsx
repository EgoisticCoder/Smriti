import React from "react";

export function BrandMark({
  className = "h-8 w-8",
  variant = "light",
}: {
  className?: string;
  variant?: "light" | "dark";
}) {
  const stroke = variant === "light" ? "#FAF7F2" : "#171A3D";
  const accent = "#F26E22";
  const gold = "#F5C451";

  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Archival rounded frame */}
      <rect
        x="3"
        y="4"
        width="34"
        height="32"
        rx="9"
        stroke={stroke}
        strokeWidth="2.2"
        strokeOpacity="0.92"
      />
      {/* Warm living memory waveform inside the frame */}
      <path
        d="M11 20H14L16.5 13L20 27L23.5 16L26 20H29"
        stroke={accent}
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="31" cy="11" r="2.2" fill={gold} />
    </svg>
  );
}
