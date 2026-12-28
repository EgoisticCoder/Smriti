"use client";

import { SmritiLoader } from "@/components/SmritiLoader";
import { useLanguage } from "@/components/LanguageProvider";

/** Calm, branded full-screen loading state using the real Smriti emblem. */
export function AppLoading({ label }: { label?: string }) {
  const { t } = useLanguage();
  return (
    <SmritiLoader
      fullScreen
      message={label || t("loaderTitle")}
      submessage={t("loaderSub")}
    />
  );
}

/** Compact section-level branded loader for in-page archive fetches. */
export function DataLoading({ label }: { label?: string }) {
  const { t } = useLanguage();
  return (
    <div className="mt-8">
      <SmritiLoader
        message={label || t("loaderTitle")}
        submessage={t("loaderSub")}
      />
    </div>
  );
}
