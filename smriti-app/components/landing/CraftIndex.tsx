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
    role: "Speech-to-Text",
    detail: "Transcribes intimate ≤30s voice stories across English, Bengali, and Hindi/Hinglish.",
  },
  {
    num: "02",
    name: "Gemma 4",
    role: "Neutral Vision",
    detail: "Drafts objective photo scene captions for human review; never guesses identities.",
  },
  {
    num: "03",
    name: "Sarvam 105B",
    role: "Grounded Memory",
    detail: "Tags memories on save and answers strictly from confirmed album entries.",
  },
  {
    num: "04",
    name: "Mayura",
    role: "Warm Translation",
    detail: "Chunked colloquial translation so family stories keep their cadence across languages.",
  },
  {
    num: "05",
    name: "Bulbul",
    role: "Voice Playback",
    detail: "Natural MP3 narration for one-line cues and cross-language playback.",
  },
  {
    num: "06",
    name: "Sarvam Prism",
    role: "Grounding Gate",
    detail: "Live System-1 verification (/v2/systemone) checking drafted answers against confirmed stories and speaker metadata.",
  },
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

        {/* Poetic Multilingual Script Frieze */}
        <RevealOnScroll className="mt-20 pt-10 flex flex-col lg:flex-row lg:items-end justify-between gap-10" delayMs={100}>
          <div className="flex flex-wrap items-baseline gap-x-8 gap-y-4">
            <span className="inline-flex items-baseline gap-2.5">
              <span className="font-editorial text-4xl sm:text-6xl text-[#F4EFE6]">
                English
              </span>
              <span className="font-code text-[10px] text-[#ABA8BA]">en-IN</span>
            </span>
            <span className="font-editorial italic text-4xl text-[#E56A32]" aria-hidden="true">
              ·
            </span>
            <span className="inline-flex items-baseline gap-2.5">
              <span lang="bn" className="font-bangla text-4xl sm:text-6xl text-[#E6BF70]">
                বাংলা
              </span>
              <span className="font-code text-[10px] text-[#ABA8BA]">bn-IN</span>
            </span>
            <span className="font-editorial italic text-4xl text-[#E56A32]" aria-hidden="true">
              ·
            </span>
            <span className="inline-flex items-baseline gap-2.5">
              <span lang="hi" className="font-sans font-medium text-4xl sm:text-5xl text-[#F4EFE6]">
                हिन्दी
              </span>
              <span className="font-code text-[10px] text-[#ABA8BA]">hi-IN</span>
            </span>
          </div>

          <p className="text-[14px] leading-relaxed text-[#ABA8BA] max-w-sm lg:text-right">
            Hinglish input supported · Expandable across Sarvam&apos;s 11 supported languages once tested end-to-end.
          </p>
        </RevealOnScroll>
      </div>
    </section>
  );
}
