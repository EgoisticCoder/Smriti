"use client";

import React, { useEffect, useState } from "react";
import { fetchSessionInfo } from "@/lib/client/session";
import { getStoredLang } from "@/lib/client/session";
import {
  ensureServiceWorkerReady,
  showPhoneNotification,
  syncPushSubscription,
} from "@/lib/notifications/client";
import {
  Bell,
  CheckCircle2,
  Download,
  Globe2,
  Headphones,
  PlusSquare,
  Share,
  Smartphone,
  X,
} from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function PwaGuideModal({
  open,
  onClose,
  canPromptInstall,
  onInstallClick,
  isIos,
  isInstalled,
}: {
  open: boolean;
  onClose: () => void;
  canPromptInstall: boolean;
  onInstallClick: () => void;
  isIos: boolean;
  isInstalled: boolean;
}) {
  const [notifPermission, setNotifPermission] = useState<string>("default");

  useEffect(() => {
    if (typeof window !== "undefined" && "Notification" in window) {
      setNotifPermission(Notification.permission);
    }
  }, [open]);

  const requestNotifs = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    const perm = await Notification.requestPermission();
    setNotifPermission(perm);
    if (perm === "granted") {
      const session = await fetchSessionInfo().catch(() => null);
      if (session?.activeFamilyId) {
        await syncPushSubscription(session.activeFamilyId, getStoredLang());
      }
      await showPhoneNotification({
        title: "Smriti reminders are on!",
        body: "You'll get timely alerts for birthdays, remembrance days, and family questions.",
        tag: "smriti-pwa-welcome",
        url: "/dashboard",
      });
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-[#121324]/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pwa-guide-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="dialog-bloom max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-[28px] border border-[#151624]/15 bg-[#FAF7F2] p-6 text-[#151624] shadow-2xl sm:p-8">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <img
              src="/icons/icon-192.png"
              alt="Smriti app icon"
              className="h-12 w-12 rounded-2xl shadow-md"
            />
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#C94B1A]">
                {isInstalled ? "Installed on Your Device" : "Install Smriti App"}
              </p>
              <h2 id="pwa-guide-title" className="font-editorial text-3xl font-semibold">
                {isInstalled ? "What to do next" : "Keep family one tap away"}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close app guide"
            className="rounded-full border border-[#151624]/15 p-2 text-[#4E4B5C] hover:border-[#C94B1A] hover:text-[#C94B1A]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Install action or iOS visual instructions */}
        {!isInstalled ? (
          <div className="mt-6 rounded-2xl border border-[#C94B1A]/30 bg-[#FFF5ED] p-4">
            {canPromptInstall ? (
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="text-sm text-[#151624]">
                  <strong>Ready to install.</strong> Adds Smriti to your Home Screen with no app store needed.
                </div>
                <button
                  type="button"
                  onClick={onInstallClick}
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-[#C94B1A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#B84014]"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>Install Now</span>
                </button>
              </div>
            ) : isIos ? (
              <div className="space-y-2.5 text-sm text-[#151624]">
                <p className="font-semibold">How to install on iPhone / iPad (Safari):</p>
                <div className="flex items-center gap-2.5 rounded-xl bg-white px-3 py-2 text-xs">
                  <Share className="h-4 w-4 shrink-0 text-[#C94B1A]" aria-hidden="true" />
                  <span>1. Tap the <strong>Share</strong> icon at the bottom of Safari.</span>
                </div>
                <div className="flex items-center gap-2.5 rounded-xl bg-white px-3 py-2 text-xs">
                  <PlusSquare className="h-4 w-4 shrink-0 text-[#C94B1A]" aria-hidden="true" />
                  <span>2. Scroll down and tap <strong>Add to Home Screen</strong>.</span>
                </div>
                <div className="flex items-center gap-2.5 rounded-xl bg-white px-3 py-2 text-xs">
                  <Smartphone className="h-4 w-4 shrink-0 text-[#C94B1A]" aria-hidden="true" />
                  <span>3. Tap <strong>Add</strong> — Smriti opens like a real app!</span>
                </div>
              </div>
            ) : (
              <p className="text-xs leading-relaxed text-[#4E4B5C]">
                Open your browser menu (<strong>⋮</strong> on Chrome/Edge) and choose{" "}
                <strong>&ldquo;Install app&rdquo;</strong> or <strong>&ldquo;Add to Home screen&rdquo;</strong> to put Smriti right beside your photos.
              </p>
            )}
          </div>
        ) : (
          <div className="mt-5 flex items-center gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-950">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
            <span>Smriti is installed on your device! Follow these 3 quick steps.</span>
          </div>
        )}

        {/* Clear visual 3-step post-download walkthrough */}
        <div className="mt-6 space-y-3">
          <div className="flex items-start gap-3.5 rounded-2xl border border-[#151624]/10 bg-white p-4">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#151624] text-[#E6BF70]">
              <Bell className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold">1. Turn on gentle family reminders</div>
              <p className="mt-0.5 text-xs text-[#4E4B5C]">
                Get timely alerts for birthdays, remembrance days, unanswered questions, and who to call for help.
              </p>
              <button
                type="button"
                onClick={requestNotifs}
                disabled={notifPermission === "granted"}
                className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-[#C94B1A] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#B84014] disabled:bg-emerald-700"
              >
                {notifPermission === "granted" ? "Reminders Enabled ✓" : "Allow Reminders"}
              </button>
            </div>
          </div>

          <div className="flex items-start gap-3.5 rounded-2xl border border-[#151624]/10 bg-white p-4">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#151624] text-[#E6BF70]">
              <Globe2 className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <div className="text-sm font-semibold">2. Pick your family&apos;s language</div>
              <p className="mt-0.5 text-xs text-[#4E4B5C]">
                Choose from all 11 Indian languages (English, Bengali, Hindi, Odia, Tamil, Telugu, Marathi, Gujarati, Kannada, Malayalam, Punjabi).
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3.5 rounded-2xl border border-[#151624]/10 bg-white p-4">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#151624] text-[#E6BF70]">
              <Headphones className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <div className="text-sm font-semibold">3. Pin Easy Listen Mode for elders</div>
              <p className="mt-0.5 text-xs text-[#4E4B5C]">
                Long-press the Smriti icon on your phone to jump straight into <strong>Easy Listen Mode</strong> or <strong>Add a Memory</strong>.
              </p>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-6 w-full rounded-full bg-[#151624] py-3 text-sm font-semibold text-white hover:bg-[#232645]"
        >
          Got it, let&apos;s go!
        </button>
      </div>
    </div>
  );
}

/**
 * Registers the Service Worker globally and exposes install state cleanly.
 * Also automatically shows the welcoming post-download guide the first time
 * a user opens Smriti in standalone installed app mode!
 */
export function usePwaInstall() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const ua = window.navigator.userAgent || "";
    setIsIos(/iPad|iPhone|iPod/.test(ua));

    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      Boolean((window.navigator as unknown as { standalone?: boolean }).standalone);
    setIsInstalled(standalone);

    if (standalone) {
      try {
        if (!window.localStorage.getItem("smriti_pwa_welcomed")) {
          window.localStorage.setItem("smriti_pwa_welcomed", "1");
          setGuideOpen(true);
        }
      } catch {
        // ignore
      }
    }

    void ensureServiceWorkerReady();

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const onAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      setGuideOpen(true);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onAppInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, []);

  const promptInstall = async () => {
    if (!deferredPrompt) {
      setGuideOpen(true);
      return;
    }
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === "accepted") {
      setIsInstalled(true);
      setDeferredPrompt(null);
      setGuideOpen(true);
    }
  };

  return {
    canPromptInstall: Boolean(deferredPrompt),
    isInstalled,
    isIos,
    guideOpen,
    setGuideOpen,
    promptInstall,
  };
}
