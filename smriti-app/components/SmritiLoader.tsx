"use client";

import React from "react";
import { motion } from "framer-motion";

interface SmritiLoaderProps {
  message?: string;
  submessage?: string;
  fullScreen?: boolean;
  tone?: "light" | "dark";
}

/**
 * Branded, museum-grade loading screen using the real Smriti family-tree emblem
 * with calm expanding concentric acoustic ripples (GPU-only transform/opacity).
 */
export function SmritiLoader({
  message = "Gathering your family memories…",
  submessage = "Connecting securely to your private archive",
  fullScreen = false,
  tone = "light",
}: SmritiLoaderProps) {
  const isDark = tone === "dark";

  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex flex-col items-center justify-center px-6 text-center ${
        fullScreen
          ? isDark
            ? "min-h-screen bg-[#0E1126] text-[#FAF7F2]"
            : "min-h-screen bg-[#F8F5EF] text-[#151A3D]"
          : isDark
            ? "min-h-[340px] rounded-[32px] bg-[#121436] py-16 text-[#FAF7F2]"
            : "min-h-[340px] rounded-[32px] border border-[#151A3D]/10 bg-[#FCF9F3] py-16 text-[#151A3D]"
      }`}
    >
      <div className="relative flex h-28 w-28 items-center justify-center">
        {[0, 1, 2].map((i) => (
          <motion.span
            key={i}
            aria-hidden="true"
            initial={{ scale: 0.72, opacity: 0.55 }}
            animate={{ scale: 1.52, opacity: 0 }}
            transition={{
              duration: 2.2,
              repeat: Infinity,
              delay: i * 0.65,
              ease: "easeOut",
            }}
            className="pointer-events-none absolute inset-0 rounded-full border border-[#E56A32]/65"
          />
        ))}
        <motion.div
          animate={{ scale: [1, 1.045, 1] }}
          transition={{ duration: 2.1, repeat: Infinity, ease: "easeInOut" }}
          className="relative z-10 h-20 w-20 overflow-hidden rounded-full bg-[#F8F5EF] shadow-[0_14px_32px_-12px_rgba(21,26,61,0.35)] ring-2 ring-[#E6BF70]/70"
        >
          <img
            src="/brand/smriti-mark.png"
            alt="Smriti"
            className="h-full w-full object-cover"
          />
        </motion.div>
      </div>

      <p className="font-editorial mt-6 text-2xl font-semibold tracking-tight sm:text-3xl">
        {message}
      </p>
      <p
        className={`mt-1.5 text-xs font-medium sm:text-sm ${
          isDark ? "text-[#CFC9E0]" : "text-[#525878]"
        }`}
      >
        {submessage}
      </p>

      <div
        className={`mt-6 h-1 w-44 overflow-hidden rounded-full ${
          isDark ? "bg-white/15" : "bg-[#151A3D]/10"
        }`}
      >
        <motion.div
          initial={{ x: "-100%" }}
          animate={{ x: "100%" }}
          transition={{ duration: 1.35, repeat: Infinity, ease: "easeInOut" }}
          className="h-full w-1/2 rounded-full bg-gradient-to-r from-[#C94B1A] via-[#E6BF70] to-[#C94B1A]"
        />
      </div>
    </div>
  );
}
