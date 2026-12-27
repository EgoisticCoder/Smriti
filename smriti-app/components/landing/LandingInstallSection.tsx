"use client";

import React from "react";
import { CheckCircle2, Download, Smartphone } from "lucide-react";
import { PwaGuideModal, usePwaInstall } from "../PwaManager";

export function LandingInstallSection() {
  const pwa = usePwaInstall();

  return (
    <>
      <section className="bg-[#FAF7F2] py-20 text-[#151624] border-t border-[#151624]/10">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-6 sm:px-10 lg:grid-cols-12 lg:px-14">
          <div className="lg:col-span-7 space-y-4">
            <p className="font-code text-[11px] uppercase tracking-[0.18em] text-[#A83C12]">
              Install Like a Real App
            </p>
            <h2 className="font-editorial text-4xl sm:text-5xl leading-[1.02]">
              One icon on your phone.{" "}
              <span className="italic text-[#C94B1A]">Gentle reminders</span> built in.
            </h2>
            <p className="max-w-xl text-[15.5px] leading-relaxed text-[#4E4B5C]">
              Install Smriti straight from your browser — no App Store or Play Store required. We show a simple 3-step visual guide right after it downloads so elders and relatives can turn on birthday reminders, pick their language, and jump straight into Easy Listen Mode.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={pwa.promptInstall}
                className="cta-pill inline-flex items-center gap-2.5 rounded-full bg-[#C94B1A] px-7 py-3.5 text-sm font-semibold text-white hover:bg-[#B84014] cursor-pointer"
              >
                {pwa.isInstalled ? (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    <span>Open App Guide</span>
                  </>
                ) : (
                  <>
                    <Download className="h-4 w-4" />
                    <span>Install Smriti App</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => pwa.setGuideOpen(true)}
                className="link-editorial text-sm font-medium text-[#151624] cursor-pointer"
              >
                See what to do after downloading
              </button>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="archival-print rounded-[24px] border border-[#151624]/10 p-6 space-y-4">
              <div className="flex items-center gap-3">
                <img
                  src="/icons/icon-192.png"
                  alt="Smriti phone icon"
                  className="h-14 w-14 rounded-2xl shadow-md"
                />
                <div>
                  <div className="font-editorial text-2xl leading-none">Smriti (স্মৃতি)</div>
                  <div className="mt-1 text-xs text-[#4E4B5C]">Works on Android, iPhone &amp; Desktop</div>
                </div>
              </div>
              <div className="space-y-2 text-xs text-[#4E4B5C]">
                <div className="flex items-center gap-2 rounded-xl bg-[#F4EFE6] px-3.5 py-2.5">
                  <Smartphone className="h-4 w-4 text-[#C94B1A] shrink-0" />
                  <span><strong>Birthdays &amp; Remembrance:</strong> timely reminders when a day arrives.</span>
                </div>
                <div className="flex items-center gap-2 rounded-xl bg-[#F4EFE6] px-3.5 py-2.5">
                  <Smartphone className="h-4 w-4 text-[#C94B1A] shrink-0" />
                  <span><strong>Family Questions:</strong> alerts when someone raises a query.</span>
                </div>
                <div className="flex items-center gap-2 rounded-xl bg-[#F4EFE6] px-3.5 py-2.5">
                  <Smartphone className="h-4 w-4 text-[#C94B1A] shrink-0" />
                  <span><strong>Helpline Built In:</strong> tap to call your family admin anytime.</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <PwaGuideModal
        open={pwa.guideOpen}
        onClose={() => pwa.setGuideOpen(false)}
        canPromptInstall={pwa.canPromptInstall}
        onInstallClick={pwa.promptInstall}
        isIos={pwa.isIos}
        isInstalled={pwa.isInstalled}
      />
    </>
  );
}
