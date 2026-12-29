"use client";

import React, { useState } from "react";
import { Check, Copy, ExternalLink, Share2 } from "lucide-react";
import { useToast } from "./ToastProvider";

interface ShareActionCardProps {
  eyebrow: string;
  title: string;
  subtitle?: string;
  code?: string;
  link: string;
  message: string;
  whatsappUrl: string;
  compact?: boolean;
  dark?: boolean;
}

export function ShareActionCard({
  eyebrow,
  title,
  subtitle,
  code,
  link,
  message,
  whatsappUrl,
  compact = false,
  dark = false,
}: ShareActionCardProps) {
  const { showToast } = useToast();
  const [copied, setCopied] = useState<"code" | "link" | "msg" | null>(null);

  const copyText = async (val: string, kind: "code" | "link" | "msg", label: string) => {
    try {
      await navigator.clipboard.writeText(val);
      setCopied(kind);
      showToast(`${label} copied`, { tone: "success" });
      window.setTimeout(() => setCopied(null), 1800);
    } catch {
      showToast("Couldn't copy automatically — select text below.", { tone: "error" });
    }
  };

  return (
    <div
      className={`overflow-hidden rounded-[22px] border shadow-[0_14px_34px_-22px_rgba(21,22,36,0.3)] ${
        dark
          ? "border-sky-300/25 bg-[#131E3E] text-[#F1F5FF]"
          : "border-[#151624]/14 bg-[#FCF9F3] text-[#151624]"
      }`}
    >
      {/* Branded Midnight Header */}
      <div className="flex items-center justify-between gap-3 bg-gradient-to-r from-[#171A3D] via-[#1B1E4B] to-[#121436] px-4 py-3 text-[#FAF7F2]">
        <div className="flex min-w-0 items-center gap-2.5">
          <img
            src="/brand/smriti-mark.png"
            alt="Smriti"
            className="h-8 w-8 shrink-0 rounded-full bg-[#F8F5EF] object-cover ring-1 ring-[#E6BF70]/70"
          />
          <div className="min-w-0">
            <div className="truncate text-[10px] font-bold uppercase tracking-[0.14em] text-[#E6BF70]">
              {eyebrow}
            </div>
            <div className="font-editorial truncate text-lg leading-tight">{title}</div>
          </div>
        </div>
        <span className="font-bn shrink-0 text-xs text-[#E6BF70]/90">স্মৃতি</span>
      </div>

      <div className={`space-y-3 ${compact ? "p-3.5" : "p-4"}`}>
        {subtitle ? (
          <p className={`text-xs leading-relaxed ${dark ? "text-[#B8CBE8]" : "text-[#4E4B5C]"}`}>
            {subtitle}
          </p>
        ) : null}

        {code ? (
          <div
            className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 ${
              dark ? "border-sky-300/20 bg-[#0B1228]" : "border-[#151624]/10 bg-white"
            }`}
          >
            <code
              className={`select-all font-mono text-sm font-bold tracking-[0.14em] ${
                dark ? "text-white" : "text-[#151624]"
              }`}
            >
              {code}
            </code>
            <button
              type="button"
              onClick={() => copyText(code, "code", "Invite code")}
              className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-semibold transition hover:bg-[#C94B1A] ${
                dark ? "bg-[#FF7A2F] text-[#0B1228] hover:text-white" : "bg-[#151624] text-white"
              }`}
            >
              {copied === "code" ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
              <span>{copied === "code" ? "Copied" : "Copy Code"}</span>
            </button>
          </div>
        ) : null}

        {/* Always-visible standalone clickable URL */}
        <div
          className={`flex items-center gap-2 rounded-xl border px-3 py-2 ${
            dark ? "border-sky-300/20 bg-[#0B1228]" : "border-[#151624]/12 bg-white"
          }`}
        >
          <a
            href={link}
            target="_blank"
            rel="noopener noreferrer"
            className={`min-w-0 flex-1 truncate text-xs font-medium underline underline-offset-2 ${
              dark
                ? "text-[#7DD3FC] decoration-sky-400/50 hover:text-white"
                : "text-[#A83C12] decoration-[#C94B1A]/40 hover:text-[#151624]"
            }`}
          >
            {link}
          </a>
          <ExternalLink
            className={`h-3.5 w-3.5 shrink-0 ${dark ? "text-[#7DD3FC]" : "text-[#525878]"}`}
            aria-hidden="true"
          />
        </div>

        {/* Clean Action Row */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => copyText(link, "link", "Link")}
            className={`inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full border px-3.5 py-2 text-[11px] font-semibold transition hover:border-[#C94B1A] ${
              dark
                ? "border-sky-300/25 bg-[#0B1228] text-white"
                : "border-[#151624]/16 bg-white text-[#151624]"
            }`}
          >
            {copied === "link" ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied === "link" ? "Link Copied" : "Copy Link"}</span>
          </button>
          <button
            type="button"
            onClick={() => copyText(message, "msg", "Full message")}
            className={`inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full border px-3.5 py-2 text-[11px] font-semibold transition hover:border-[#C94B1A] ${
              dark
                ? "border-sky-300/25 bg-[#0B1228] text-white"
                : "border-[#151624]/16 bg-white text-[#151624]"
            }`}
          >
            {copied === "msg" ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied === "msg" ? "Copied!" : "Copy Message"}</span>
          </button>
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-[#1B8A4E] px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#157340] sm:w-auto sm:flex-1"
          >
            <Share2 className="h-3.5 w-3.5" />
            <span>WhatsApp</span>
          </a>
        </div>
      </div>
    </div>
  );
}
