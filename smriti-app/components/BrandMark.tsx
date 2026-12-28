import React from "react";

export function BrandMark({
  className = "h-8 w-8",
  variant = "dark",
}: {
  className?: string;
  variant?: "dark" | "light";
}) {
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full ${
        variant === "light"
          ? "ring-1 ring-white/25 bg-[#F8F5EF]"
          : "ring-1 ring-[#151A3D]/15 bg-[#F8F5EF]"
      } ${className}`}
    >
      <img
        src="/brand/smriti-mark.png"
        alt="Smriti emblem"
        className="h-full w-full object-cover"
        decoding="async"
      />
    </span>
  );
}
