"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { launchDemoSandbox } from "@/lib/client/session";

interface HeroActionsProps {
  onStartSandbox?: () => void | Promise<void>;
}

export function HeroActions({ onStartSandbox }: HeroActionsProps) {
  const router = useRouter();
  const [modalOpen, setModalOpen] = useState(false);
  const [tab, setTab] = useState<"create" | "join">("create");
  const [busy, setBusy] = useState(false);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!modalOpen) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setModalOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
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
          : "Could not start demo sandbox. Please open /open."
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="flex flex-wrap items-center gap-6">
        <button
          type="button"
          onClick={handleSandboxClick}
          disabled={busy}
          data-sandbox-hook="POST /api/sandbox"
          className="cta-pill inline-flex items-center gap-3 rounded-full bg-[#C94B1A] hover:bg-[#B84014] px-7 py-3.5 text-[14.5px] font-medium tracking-[0.01em] text-[#FAF7F2] disabled:opacity-70 cursor-pointer"
        >
          {busy ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Preparing sandbox…</span>
            </>
          ) : (
            <>
              <span>Try Demo Sandbox</span>
              <span aria-hidden="true">→</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="link-editorial text-[14.5px] font-medium text-[#151624] hover:text-[#A83C12] transition-colors cursor-pointer"
        >
          Open My Family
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

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#121324]/70 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="family-dialog-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setModalOpen(false);
          }}
        >
          <div className="dialog-bloom w-full max-w-md bg-[#FAF7F2] text-[#151624] border border-[#151624]/15 rounded-[6px] p-7 sm:p-8 shadow-[0_32px_90px_-24px_rgba(18,19,36,0.55)]">
            <div className="flex items-start justify-between gap-4 mb-6">
              <div>
                <p className="font-code text-[10px] tracking-[0.16em] text-[#A83C12] uppercase mb-1.5">
                  Private Family Album
                </p>
                <h3
                  id="family-dialog-title"
                  className="font-editorial text-4xl leading-none text-[#151624]"
                >
                  Open My Family
                </h3>
              </div>
              <button
                ref={closeRef}
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close Open My Family dialog"
                className="w-9 h-9 rounded-full border border-[#151624]/16 text-[#151624] hover:border-[#C94B1A] hover:text-[#C94B1A] flex items-center justify-center text-lg transition-colors cursor-pointer"
              >
                ×
              </button>
            </div>

            <div
              className="flex border-b border-[#151624]/14 mb-6 gap-6"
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
                    className={`pb-3 text-[14px] font-medium border-b-2 -mb-[1px] transition-colors cursor-pointer ${
                      active
                        ? "border-[#C94B1A] text-[#151624]"
                        : "border-transparent text-[#4E4B5C] hover:text-[#151624]"
                    }`}
                  >
                    {key === "create" ? "Create Family" : "Join Family"}
                  </button>
                );
              })}
            </div>

            {tab === "create" ? (
              <div className="space-y-4 text-[14.5px] leading-relaxed text-[#4E4B5C]">
                <p>
                  Start a private family album with multiple stories per photo, easy voice-guided setup, birthday reminders, and a family help number.
                </p>
                <Link
                  href="/open?mode=create"
                  className="cta-pill mt-2 w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#151624] hover:bg-[#C94B1A] px-6 py-3 text-sm font-medium text-[#FAF7F2]"
                >
                  Continue to Create Family →
                </Link>
              </div>
            ) : (
              <div className="space-y-4 text-[14.5px] leading-relaxed text-[#4E4B5C]">
                <p>
                  Have an invite code from a relative? Join your family circle by typing or speaking — no complicated signup needed.
                </p>
                <Link
                  href="/open?mode=join"
                  className="cta-pill mt-2 w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#151624] hover:bg-[#C94B1A] px-6 py-3 text-sm font-medium text-[#FAF7F2]"
                >
                  Continue to Join Family →
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
