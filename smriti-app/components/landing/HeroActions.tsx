"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { launchDemoSandbox } from "@/lib/client/session";
import { LandingText } from "./LandingText";

interface HeroActionsProps {
  onStartSandbox?: () => void | Promise<void>;
}

export function HeroActions({ onStartSandbox }: HeroActionsProps) {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [tab, setTab] = useState<"create" | "join">("create");
  const [busy, setBusy] = useState(false);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!modalOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setModalOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [modalOpen]);

  const handleSandboxClick = async () => {
    if (busy) return;
    setErrMsg(null);
    setBusy(true);
    try {
      if (onStartSandbox) {
        await onStartSandbox();
      } else {
        await launchDemoSandbox();
      }
      router.push("/listen?demo=1");
    } catch (err) {
      setErrMsg(
        err instanceof Error
          ? err.message
          : "Could not start demo sandbox. Please open My Family."
      );
    } finally {
      setBusy(false);
    }
  };

  const dialog =
    modalOpen && mounted
      ? createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center p-4 sm:p-6"
            style={{ backgroundColor: "rgba(12, 13, 24, 0.78)" }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="family-dialog-title"
            onClick={(e) => {
              if (e.target === e.currentTarget) setModalOpen(false);
            }}
          >
            <div
              className="relative w-full max-w-md rounded-2xl border border-[#151624]/15 bg-[#FAF7F2] p-7 text-[#151624] sm:p-8"
              style={{
                boxShadow: "0 36px 96px -20px rgba(8, 10, 24, 0.65)",
              }}
            >
              <div className="mb-6 flex items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <img
                    src="/brand/smriti-mark.png"
                    alt="Smriti"
                    className="h-11 w-11 rounded-full bg-[#F8F5EF] object-cover ring-1 ring-[#151624]/12 shadow-sm"
                  />
                  <div>
                    <p className="font-code mb-1 text-[10px] uppercase tracking-[0.16em] text-[#A83C12]">
                      <LandingText k="modalEyebrow" fallback="Private Family Album" />
                    </p>
                    <h3
                      id="family-dialog-title"
                      className="font-editorial text-3xl leading-none text-[#151624] sm:text-4xl"
                    >
                        <LandingText k="ctaOpenFamily" fallback="Open My Family" />
                    </h3>
                  </div>
                </div>
                <button
                  ref={closeRef}
                  type="button"
                  onClick={() => setModalOpen(false)}
                  aria-label="Close Open My Family dialog"
                  className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#151624]/20 bg-white text-lg text-[#151624] transition-colors hover:border-[#C94B1A] hover:text-[#C94B1A]"
                >
                  ×
                </button>
              </div>

              <div
                className="mb-6 flex gap-6 border-b border-[#151624]/14"
                role="tablist"
                aria-label="Family access options"
              >
                {(["create", "join"] as const).map((key) => {
                  const active = tab === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setTab(key)}
                      className={`-mb-[1px] cursor-pointer border-b-2 pb-3 text-[14px] font-semibold transition-colors ${
                        active
                          ? "border-[#C94B1A] text-[#151624]"
                          : "border-transparent text-[#4E4B5C] hover:text-[#151624]"
                      }`}
                    >
                      {key === "create" ? (
                        <LandingText k="modalCreateTab" fallback="Create Family" />
                      ) : (
                        <LandingText k="modalJoinTab" fallback="Join Family" />
                      )}
                    </button>
                  );
                })}
              </div>

              {tab === "create" ? (
                <div className="space-y-4 text-[14.5px] leading-relaxed text-[#4E4B5C]">
                  <p>
                    <LandingText
                      k="modalCreateBody"
                      fallback="Start a private family album with multiple stories per photo, easy voice-guided setup, birthday reminders, and a family help number."
                    />
                  </p>
                  <Link
                    href="/open?mode=create"
                    onClick={() => setModalOpen(false)}
                    className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#151624] px-6 py-3.5 text-sm font-semibold text-[#FAF7F2] transition-colors hover:bg-[#C94B1A]"
                  >
                    <LandingText k="modalCreateCta" fallback="Continue to Create Family →" />
                  </Link>
                </div>
              ) : (
                <div className="space-y-4 text-[14.5px] leading-relaxed text-[#4E4B5C]">
                  <p>
                    <LandingText
                      k="modalJoinBody"
                      fallback="Have an invite code from a relative? Join your family circle by typing or speaking — no complicated signup needed."
                    />
                  </p>
                  <Link
                    href="/open?mode=join"
                    onClick={() => setModalOpen(false)}
                    className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#151624] px-6 py-3.5 text-sm font-semibold text-[#FAF7F2] transition-colors hover:bg-[#C94B1A]"
                  >
                    <LandingText k="modalJoinCta" fallback="Continue to Join Family →" />
                  </Link>
                </div>
              )}

              <div className="mt-5 border-t border-[#151624]/10 pt-4 text-center">
                <Link
                  href="/dashboard"
                  onClick={() => setModalOpen(false)}
                  className="text-xs font-semibold text-[#A83C12] hover:underline"
                >
                  <LandingText k="modalAlreadyMember" fallback="Already in a family? Open Dashboard →" />
                </Link>
              </div>
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <>
      <div className="flex flex-wrap items-center gap-5 sm:gap-6">
        <button
          type="button"
          onClick={handleSandboxClick}
          disabled={busy}
          data-sandbox-hook="POST /api/sandbox"
          className="cta-pill inline-flex cursor-pointer items-center gap-3 rounded-full bg-[#C94B1A] px-7 py-3.5 text-[14.5px] font-medium tracking-[0.01em] text-[#FAF7F2] hover:bg-[#B84014] disabled:opacity-70"
        >
          {busy ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span><LandingText k="heroPreparingSandbox" fallback="Preparing sandbox…" /></span>
            </>
          ) : (
            <>
            <LandingText k="ctaSandbox" fallback="Try Demo Sandbox" />
              <span aria-hidden="true">→</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="link-editorial cursor-pointer text-[14.5px] font-semibold text-[#151624] transition-colors hover:text-[#A83C12]"
        >
          <LandingText k="ctaOpenFamily" fallback="Open My Family" />
        </button>
      </div>

      {errMsg ? (
        <p
          role="alert"
          className="mt-3 max-w-md rounded-md border border-[#C94B1A]/35 bg-[#FFF5ED] px-3.5 py-2 text-xs text-[#8C310C]"
        >
          {errMsg}
        </p>
      ) : null}

      {dialog}
    </>
  );
}
