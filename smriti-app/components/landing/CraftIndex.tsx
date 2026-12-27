import React from "react";
import { RevealOnScroll } from "./RevealOnScroll";

const CAPABILITIES: Array<{
  num: string;
  name: string;
  role: string;
  detail: string;
  planned?: boolean;
}> = [
  {
    num: "01",
    name: "Dictate",
    role: "Voice to Text",
    detail: "Turns short 30-second family stories and spoken questions into clean text across 11 Indian languages.",
  },
  {
    num: "02",
    name: "Gemma 4",
    role: "Gentle Photo Notes",
    detail: "Writes a simple description of the place and mood in a photo. Never tries to guess anyone's face or name.",
  },
  {
    num: "03",
    name: "Sarvam 105B",
    role: "Smart Recall",
    detail: "Finds the exact sentence you asked about (not the whole story), combines two relatives' stories, and suggests warm trip names.",
  },
  {
    num: "04",
    name: "Mayura",
    role: "Everyday Translation",
    detail: "Translates stories into warm, natural everyday language across all 11 Indian languages so nothing feels stiff.",
  },
  {
    num: "05",
    name: "Bulbul",
    role: "Spoken Playback",
    detail: "Reads short translated answers aloud in natural regional voices — always clearly labeled as AI voice.",
  },
  {
    num: "06",
    name: "Sarvam Prism",
    role: "Truth Check",
    detail: "Double-checks every answer against confirmed family stories before speaking so Smriti never makes anything up.",
  },
];

const ALL_LANG_CHIPS = [
  { name: "English", code: "EN" },
  { name: "বাংলা", code: "BN", lang: "bn" },
  { name: "हिन्दी", code: "HI", lang: "hi" },
  { name: "ગુજરાતી", code: "GU" },
  { name: "ಕನ್ನಡ", code: "KN" },
  { name: "മലയാളം", code: "ML" },
  { name: "मराठी", code: "MR" },
  { name: "ଓଡ଼ିଆ", code: "OD" },
  { name: "ਪੰਜਾਬੀ", code: "PA" },
  { name: "தமிழ்", code: "TA" },
  { name: "తెలుగు", code: "TE" },
];

/** Deep nocturnal ink-indigo editorial index showcasing the understated Sarvam engine. */
export function CraftIndex() {
  return (
    <section
      id="craft"
      aria-labelledby="craft-heading"
      className="relative w-full py-24 sm:py-32 night-velvet text-[#F4EFE6] overflow-hidden"
    >
      <div className="max-w-7xl mx-auto px-6 sm:px-10 lg:px-14">
        {/* Chapter header */}
        <RevealOnScroll className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end mb-16">
          <div className="lg:col-span-8">
            <p className="font-code text-[11px] tracking-[0.18em] text-[#E6BF70] uppercase mb-4">
              Under the hood · Powered by Sarvam
            </p>
            <h2
              id="craft-heading"
              className="font-editorial text-5xl sm:text-6xl lg:text-7xl leading-[0.98] tracking-[-0.02em] text-[#F4EFE6]"
            >
              Quiet intelligence,
              <br />
              <span className="italic text-[#E56A32]">never</span> center stage.
            </h2>
          </div>
          <div className="lg:col-span-4 lg:text-right">
            <p className="text-[15px] text-[#ABA8BA] leading-relaxed">
              Six focused stages working behind the linen cover — so the only thing you ever notice is the voice of someone you love.
            </p>
          </div>
        </RevealOnScroll>

        {/* Razor-sharp editorial index ledger */}
        <div className="border-t border-[#F4EFE6]/16 divide-y divide-[#F4EFE6]/14 border-b border-[#F4EFE6]/16">
          {CAPABILITIES.map((cap, idx) => (
            <RevealOnScroll key={cap.num} delayMs={idx * 45}>
              <div className="group grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-8 py-7 sm:py-8 items-baseline transition-colors duration-300 hover:bg-[#F4EFE6]/[0.025] px-2 -mx-2 rounded-[2px]">
                <span className="md:col-span-1 font-code text-[11px] tracking-[0.14em] text-[#E6BF70]">
                  {cap.num}
                </span>

                <div className="md:col-span-4 flex items-baseline gap-3 flex-wrap">
                  <h3 className="font-editorial text-3xl sm:text-4xl text-[#F4EFE6] group-hover:text-[#E56A32] transition-colors duration-300">
                    {cap.name}
                  </h3>
                  {cap.planned && (
                    <span className="font-code text-[9px] tracking-[0.14em] uppercase text-[#E6BF70] border border-[#E6BF70]/45 px-2 py-0.5 rounded-full">
                      Planned
                    </span>
                  )}
                </div>

                <span className="md:col-span-2 font-code text-[10.5px] tracking-[0.12em] text-[#ABA8BA] uppercase">
                  {cap.role}
                </span>

                <p className="md:col-span-5 text-[15px] leading-relaxed text-[#ABA8BA] group-hover:text-[#F4EFE6]/90 transition-colors duration-300">
                  {cap.detail}
                </p>
              </div>
            </RevealOnScroll>
          ))}
        </div>

        {/* Poetic Multilingual Script Frieze — All 11 Sarvam Languages Live */}
        <RevealOnScroll className="mt-20 pt-10 border-t border-[#F4EFE6]/12 flex flex-col gap-6" delayMs={100}>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="font-code text-[10.5px] tracking-[0.18em] uppercase text-[#E6BF70]">
              All 11 Indian languages live today
            </p>
            <p className="text-[13.5px] text-[#ABA8BA]">
              Switch languages anytime across both dashboard and Easy Listen Mode.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {ALL_LANG_CHIPS.map((l) => (
              <span
                key={l.code}
                lang={l.lang}
                className="inline-flex items-baseline gap-2 rounded-full border border-[#F4EFE6]/18 bg-[#F4EFE6]/[0.05] px-4 py-2 text-[#F4EFE6]"
              >
                <span className="text-lg font-medium">{l.name}</span>
                <span className="font-code text-[9.5px] text-[#E6BF70]">{l.code}</span>
              </span>
            ))}
          </div>
        </RevealOnScroll>
      </div>
    </section>
  );
}
